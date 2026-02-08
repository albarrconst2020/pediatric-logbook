"use client";

import { useState, useRef } from "react";
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  getDocs,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import pediatricDiagnoses from "@/data/pediatricDiagnoses.json";
import locations from "@/data/locations.json";

interface Locations {
  [province: string]: {
    [municipality: string]: string[];
  };
}

const locData: Locations = locations as Locations;

// Religion & Ethnicity Lists
const religions = [
  "Catholic",
  "Iglesia ni Cristo",
  "Islam",
  "Evangelical / Protestant",
  "Aglipayan (Philippine Independent Church)",
  "Buddhism",
  "Jehovah's Witness",
  "Seventh-day Adventist",
  "Hinduism",
  "Other",
];

const ethnicities = [
  "Tagalog",
  "Cebuano",
  "Ilocano",
  "Hiligaynon / Ilonggo",
  "Bicolano",
  "Waray",
  "Kapampangan",
  "Pangasinense",
  "Tausug",
  "Maguindanaon",
  "Maranao",
  "Kinaray-a",
  "Surigaonon",
  "Chavacano",
  "Sama / Sinama / Badjao",
  "Yakan",
  "Jama Mapun",
  "Iranun",
  "Other",
];

export default function AdmissionPage() {
  const [loading, setLoading] = useState(false);

  // --- Diagnosis ---
  const [searchDiagnosis, setSearchDiagnosis] = useState("");
  const [highlightDiagnosis, setHighlightDiagnosis] = useState(0);
  const [customDiagnosis, setCustomDiagnosis] = useState("");

  // --- Religion ---
  const [searchReligion, setSearchReligion] = useState("");
  const [highlightReligion, setHighlightReligion] = useState(0);
  const [customReligion, setCustomReligion] = useState("");

  // --- Ethnicity ---
  const [searchEthnicity, setSearchEthnicity] = useState("");
  const [highlightEthnicity, setHighlightEthnicity] = useState(0);
  const [customEthnicity, setCustomEthnicity] = useState("");

  const ulRefDiagnosis = useRef<HTMLUListElement>(null);

  const [form, setForm] = useState({
    hospitalNo: "",
    name: "",
    age: "",
    sex: "",
    religion: "",
    tribe: "",
    barangay: "",
    municipality: "",
    province: "",
    diagnosis: "",
  });

  // --- Location cascading state ---
  const [provinces] = useState(Object.keys(locData));
  const [municipalities, setMunicipalities] = useState<string[]>([]);
  const [barangays, setBarangays] = useState<string[]>([]);

  // --- Form Handlers ---
  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // ✅ Province handler
  function handleProvinceChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const province = e.target.value;
    const municipalities = province ? Object.keys(locData[province]) : [];
    const municipality = municipalities[0] || "";
    const barangays = municipality ? locData[province][municipality] : [];
    const barangay = barangays[0] || "";

    setForm({ ...form, province, municipality, barangay });
    setMunicipalities(municipalities);
    setBarangays(barangays);
  }

  // ✅ Municipality handler
  function handleMunicipalityChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const municipality = e.target.value;
    const barangays = form.province && municipality ? locData[form.province][municipality] : [];
    const barangay = barangays[0] || "";

    setForm({ ...form, municipality, barangay });
    setBarangays(barangays);
  }

  function handleBarangayChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const barangay = e.target.value;
    setForm({ ...form, barangay });
  }

  // --- Filtered lists ---
  const filteredDiagnoses = pediatricDiagnoses.filter(
    (d) =>
      d.name.toLowerCase().includes(searchDiagnosis.toLowerCase()) ||
      d.code.toLowerCase().includes(searchDiagnosis.toLowerCase())
  );

  const filteredReligions = Array.from(
    new Set(
      religions.filter((r) =>
        r.toLowerCase().includes(searchReligion.toLowerCase())
      )
    )
  );

  const filteredEthnicities = Array.from(
    new Set(
      ethnicities.filter((e) =>
        e.toLowerCase().includes(searchEthnicity.toLowerCase())
      )
    )
  );

  // --- Keyboard navigation ---
  function handleKeyDown(
    e: React.KeyboardEvent<HTMLInputElement>,
    type: "diagnosis" | "religion" | "ethnicity"
  ) {
    let listLength = 0;
    let highlight = 0;
    let setHighlight: (n: number) => void;

    if (type === "diagnosis") {
      listLength = filteredDiagnoses.length;
      highlight = highlightDiagnosis;
      setHighlight = setHighlightDiagnosis;
    } else if (type === "religion") {
      listLength = filteredReligions.length;
      highlight = highlightReligion;
      setHighlight = setHighlightReligion;
    } else {
      listLength = filteredEthnicities.length;
      highlight = highlightEthnicity;
      setHighlight = setHighlightEthnicity;
    }

    if (listLength === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((highlight + 1) % listLength);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((highlight - 1 + listLength) % listLength);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (type === "diagnosis") {
        const selected = filteredDiagnoses[highlight];
        if (selected) {
          setForm({ ...form, diagnosis: selected.code });
          setSearchDiagnosis(selected.name);
          setHighlightDiagnosis(0);
        }
      } else if (type === "religion") {
        const selected = filteredReligions[highlight];
        if (selected) {
          setForm({ ...form, religion: selected });
          setSearchReligion(selected);
          setHighlightReligion(0);
        }
      } else {
        const selected = filteredEthnicities[highlight];
        if (selected) {
          setForm({ ...form, tribe: selected });
          setSearchEthnicity(selected);
          setHighlightEthnicity(0);
        }
      }
    }
  }

  // --- Hospital Number check ---
  async function handleHospitalNoBlur() {
    if (!form.hospitalNo) return;

    const q = query(
      collection(db, "admissions"),
      where("hospitalNo", "==", form.hospitalNo),
      orderBy("admittedAt", "desc"),
      limit(1)
    );
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const lastAdmission = snapshot.docs[0].data() as any;
      const status = lastAdmission.status || "";

      if (status === "admitted") {
        alert("Patient is already admitted and cannot be admitted again.");
        setForm({ ...form, hospitalNo: "" });
      } else {
        // Auto-fill patient info if last admission is discharged
        setForm({
          ...form,
          name: lastAdmission.name || "",
          age: lastAdmission.age || "",
          sex: lastAdmission.sex || "",
          religion: lastAdmission.religion || "",
          tribe: lastAdmission.tribe || "",
          province: lastAdmission.province || "",
          municipality: lastAdmission.municipality || "",
          barangay: lastAdmission.barangay || "",
          hospitalNo: form.hospitalNo,
          diagnosis: "",
        });

        // Update cascading location
        if (lastAdmission.province) {
          const mun = Object.keys(locData[lastAdmission.province] || []);
          setMunicipalities(mun);
          if (lastAdmission.municipality) {
            setBarangays(locData[lastAdmission.province][lastAdmission.municipality] || []);
          }
        }

        // Update search inputs for Religion / Ethnicity
        setSearchReligion(lastAdmission.religion || "");
        setSearchEthnicity(lastAdmission.tribe || "");
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!form.diagnosis) return alert("Please select a diagnosis");
    if (form.diagnosis === "OTHER" && !customDiagnosis.trim())
      return alert("Please specify the diagnosis for Others");
    if (form.religion === "Other" && !customReligion.trim())
      return alert("Please specify the religion for Others");
    if (form.tribe === "Other" && !customEthnicity.trim())
      return alert("Please specify the ethnicity for Others");

    // Validate location before submit
    if (!form.province || !form.municipality || !form.barangay) {
      return alert("Please select Province, Municipality, and Barangay");
    }

    setLoading(true);

    try {
      await addDoc(collection(db, "admissions"), {
        ...form,
        age: Number(form.age),
        status: "admitted",
        admittedAt: serverTimestamp(),
        diagnosisName:
          form.diagnosis === "OTHER"
            ? customDiagnosis
            : pediatricDiagnoses.find((d) => d.code === form.diagnosis)?.name || "",
        religionName: form.religion === "Other" ? customReligion : form.religion,
        ethnicityName: form.tribe === "Other" ? customEthnicity : form.tribe,
      });

      alert("Patient successfully admitted");

      // Reset form
      setForm({
        hospitalNo: "",
        name: "",
        age: "",
        sex: "",
        religion: "",
        tribe: "",
        barangay: "",
        municipality: "",
        province: "",
        diagnosis: "",
      });
      setSearchDiagnosis("");
      setHighlightDiagnosis(0);
      setCustomDiagnosis("");
      setSearchReligion("");
      setHighlightReligion(0);
      setCustomReligion("");
      setSearchEthnicity("");
      setHighlightEthnicity(0);
      setCustomEthnicity("");
      setMunicipalities([]);
      setBarangays([]);
    } catch (error) {
      console.error("Error admitting patient:", error);
      alert("Failed to admit patient");
    }

    setLoading(false);
  }

  return (
    <main className="min-h-screen bg-yellow-50 p-6">
      <div className="max-w-4xl mx-auto bg-green-50 p-6 rounded-2xl shadow-lg relative overflow-hidden">
        {/* Logo */}
        <div className="flex justify-center mb-4">
          <img
            src="/logo1.png"
            alt="Hospital Logo"
            className="h-25 w-auto animate-none"
          />
        </div>

        {/* Decorative Image */}
        <img
          src="/logo3.png"
          alt="Decorative Kids"
          className="absolute top-4 right-4 h-84 opacity-50 pointer-events-none"
        />

        <h1 className="text-3xl font-bold mb-6 text-green-800 text-center">
          Pediatric Ward Admission
        </h1>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {/* Hospital Number */}
          <input
            name="hospitalNo"
            placeholder="Hospital Number"
            value={form.hospitalNo}
            onChange={handleChange}
            onBlur={handleHospitalNoBlur}
            className="input bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
            required
          />

          {/* Name */}
          <input
            name="name"
            placeholder="Patient Name"
            value={form.name}
            onChange={handleChange}
            className="input bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
            required
          />

          {/* Age */}
          <input
            name="age"
            type="number"
            placeholder="Age"
            value={form.age}
            onChange={handleChange}
            className="input bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
            required
          />

          {/* Sex */}
          <select
            name="sex"
            value={form.sex}
            onChange={handleChange}
            className="input bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
            required
          >
            <option value="">Sex</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>

          {/* Religion */}
          <div className="relative">
            <input
              type="text"
              placeholder="Type to search religion"
              value={searchReligion}
              onChange={(e) => {
                setSearchReligion(e.target.value);
                setForm({ ...form, religion: "" });
                setCustomReligion("");
                setHighlightReligion(0);
              }}
              onKeyDown={(e) => handleKeyDown(e, "religion")}
              className="input w-full bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
              required
            />

            {searchReligion && !form.religion && filteredReligions.length > 0 && (
              <ul className="absolute z-10 bg-white border-green-400 mt-1 w-full max-h-40 overflow-y-auto rounded shadow">
                {filteredReligions.map((r, idx) => (
                  <li
                    key={r}
                    onClick={() => {
                      setForm({ ...form, religion: r });
                      setSearchReligion(r);
                      setHighlightReligion(0);
                    }}
                    className={`p-2 cursor-pointer ${
                      idx === highlightReligion ? "bg-green-200" : ""
                    }`}
                  >
                    {r}
                  </li>
                ))}
              </ul>
            )}

            {form.religion === "Other" && (
              <input
                type="text"
                placeholder="Specify religion"
                value={customReligion}
                onChange={(e) => setCustomReligion(e.target.value)}
                className="input mt-2 w-full bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
                required
              />
            )}
          </div>

          {/* Ethnicity */}
          <div className="relative">
            <input
              type="text"
              placeholder="Type to search ethnicity"
              value={searchEthnicity}
              onChange={(e) => {
                setSearchEthnicity(e.target.value);
                setForm({ ...form, tribe: "" });
                setCustomEthnicity("");
                setHighlightEthnicity(0);
              }}
              onKeyDown={(e) => handleKeyDown(e, "ethnicity")}
              className="input w-full bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
              required
            />

            {searchEthnicity && !form.tribe && filteredEthnicities.length > 0 && (
              <ul className="absolute z-10 bg-white border-green-400 mt-1 w-full max-h-40 overflow-y-auto rounded shadow">
                {filteredEthnicities.map((e, idx) => (
                  <li
                    key={e}
                    onClick={() => {
                      setForm({ ...form, tribe: e });
                      setSearchEthnicity(e);
                      setHighlightEthnicity(0);
                    }}
                    className={`p-2 cursor-pointer ${
                      idx === highlightEthnicity ? "bg-green-200" : ""
                    }`}
                  >
                    {e}
                  </li>
                ))}
              </ul>
            )}

            {form.tribe === "Other" && (
              <input
                type="text"
                placeholder="Specify ethnicity"
                value={customEthnicity}
                onChange={(e) => setCustomEthnicity(e.target.value)}
                className="input mt-2 w-full bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
                required
              />
            )}
          </div>

          {/* Province / Municipality / Barangay */}
          <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-2">
            <select
              name="province"
              value={form.province}
              onChange={handleProvinceChange}
              className="input bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
              required
            >
              <option value="">Province</option>
              {provinces.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              name="municipality"
              value={form.municipality}
              onChange={handleMunicipalityChange}
              className="input bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
              required
              disabled={!municipalities.length}
            >
              <option value="">Municipality</option>
              {municipalities.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              name="barangay"
              value={form.barangay}
              onChange={handleBarangayChange}
              className="input bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
              required
              disabled={!barangays.length}
            >
              <option value="">Barangay</option>
              {barangays.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Diagnosis */}
          <div className="md:col-span-2 relative">
            <input
              type="text"
              placeholder="Type to search diagnosis"
              value={searchDiagnosis}
              onChange={(e) => {
                setSearchDiagnosis(e.target.value);
                setForm({ ...form, diagnosis: "" });
                setCustomDiagnosis("");
                setHighlightDiagnosis(0);
              }}
              onKeyDown={(e) => handleKeyDown(e, "diagnosis")}
              className="input w-full bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
              required
            />

            {searchDiagnosis && !form.diagnosis && filteredDiagnoses.length > 0 && (
              <ul
                ref={ulRefDiagnosis}
                className="absolute z-10 bg-white border-green-400 mt-1 w-full max-h-40 overflow-y-auto rounded shadow"
              >
                {filteredDiagnoses.map((d, idx) => (
                  <li
                    key={d.code}
                    onClick={() => {
                      setForm({ ...form, diagnosis: d.code });
                      setSearchDiagnosis(d.name);
                      setHighlightDiagnosis(0);
                    }}
                    className={`p-2 cursor-pointer ${
                      idx === highlightDiagnosis ? "bg-green-200" : ""
                    }`}
                  >
                    {d.name} ({d.code})
                  </li>
                ))}
              </ul>
            )}
          </div>

          {form.diagnosis === "OTHER" && (
            <input
              type="text"
              placeholder="Specify diagnosis"
              value={customDiagnosis}
              onChange={(e) => setCustomDiagnosis(e.target.value)}
              className="input md:col-span-2 bg-yellow-100 border-green-400 focus:ring-green-300 focus:border-green-400"
              required
            />
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="md:col-span-2 bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:opacity-50"
          >
            {loading ? "Saving..." : "Admit Patient"}
          </button>
        </form>
      </div>
    </main>
  );
}
