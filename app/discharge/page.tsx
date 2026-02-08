"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  serverTimestamp,
  doc,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { db } from "@/lib/firebase";
import ProtectedLayout from "../../components/ProtectedLayout";
import { roles } from "../../lib/role";

interface Patient {
  hospitalNo: string;
  name: string;
  age: number;
  sex: string;
  religion: string;
  tribe: string;
  barangay: string;
  municipality: string;
  province: string;
  diagnosis: string;
}

/* -----------------------------
   WRAPPER WITH ROLE PROTECTION
-------------------------------- */
export default function DischargePageWrapper() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const auth = getAuth();
    const user = auth.currentUser;

    if (!user) {
      router.replace("/login");
      return;
    }

    const username = user.email?.split("@")[0] || "";

    if (!roles.fullAccess.includes(username)) {
      router.replace("/");
      return;
    }

    setAllowed(true);
    setChecking(false);
  }, [router]);

  if (checking) {
    return (
      <ProtectedLayout>
        <div className="min-h-screen flex items-center justify-center text-green-800 font-semibold">
          Checking access…
        </div>
      </ProtectedLayout>
    );
  }

  if (!allowed) return null;

  return (
    <ProtectedLayout>
      <DischargePage />
    </ProtectedLayout>
  );
}

/* -----------------------------
   ACTUAL DISCHARGE PAGE
-------------------------------- */
function DischargePage() {
  const [hospitalNo, setHospitalNo] = useState("");
  const [patient, setPatient] = useState<Patient | null>(null);
  const [docId, setDocId] = useState("");
  const [loading, setLoading] = useState(false);

  // Alert state
  const [alert, setAlert] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  function showAlert(message: string, type: "success" | "error") {
    setAlert({ message, type });
    setTimeout(() => setAlert(null), 3500);
  }

  // Step 1: Search patient
  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!hospitalNo) {
      showAlert("Please enter hospital number", "error");
      return;
    }

    setLoading(true);
    setPatient(null);

    try {
      const admissionsRef = collection(db, "admissions");
      const q = query(
        admissionsRef,
        where("hospitalNo", "==", hospitalNo),
        where("status", "==", "admitted")
      );
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        showAlert(
          "No currently admitted patient found with this hospital number",
          "error"
        );
        setLoading(false);
        return;
      }

      const docSnap = querySnapshot.docs[0];
      setDocId(docSnap.id);
      setPatient(docSnap.data() as Patient);
      showAlert("Patient record found", "success");
    } catch (error) {
      console.error("Search failed:", error);
      showAlert("Failed to fetch patient", "error");
    }

    setLoading(false);
  }

  // Step 2: Discharge patient
  async function handleDischarge() {
    if (!docId) return;

    setLoading(true);

    try {
      await updateDoc(doc(db, "admissions", docId), {
        status: "discharged",
        dischargedAt: serverTimestamp(),
      });

      showAlert(`Patient ${patient?.name} successfully discharged`, "success");
      setPatient(null);
      setHospitalNo("");
      setDocId("");
    } catch (error) {
      console.error("Discharge failed:", error);
      showAlert("Failed to discharge patient", "error");
    }

    setLoading(false);
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-yellow-50 to-green-50 p-6 flex flex-col items-center font-[ComicNeue]">
      {/* Centered Animated Alert */}
      {alert && (
        <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
          <div
            className={`px-6 py-4 rounded-xl shadow-lg text-white font-semibold animate-scaleIn pointer-events-auto
            ${alert.type === "success" ? "bg-green-600" : "bg-red-600"}`}
          >
            {alert.message}
          </div>
        </div>
      )}

      <div className="max-w-md w-full relative bg-white/70 backdrop-blur-md rounded-3xl shadow-2xl p-6 overflow-hidden">
        {/* Logo */}
        <div className="flex justify-center mb-4">
          <img
            src="/logo2.png"
            alt="Hospital Logo"
            className="h-52 w-auto"
          />
        </div>

        {/* Decorative Kid Image */}
        <img
          src="/logo1.png"
          alt="Decorative Kids"
          className="absolute top-4 right-4 h-24 opacity-20 pointer-events-none"
        />

        <h1 className="text-3xl font-extrabold text-green-800 text-center mb-6">
          Pediatric Patient Discharge
        </h1>

        {/* Search Form */}
        <form onSubmit={handleSearch} className="flex flex-col gap-4 mb-6">
          <input
            type="text"
            placeholder="Hospital Number"
            value={hospitalNo}
            onChange={(e) => setHospitalNo(e.target.value)}
            className="input bg-yellow-100 border border-green-400 focus:ring-2 focus:ring-green-300 focus:border-green-400 rounded-xl px-3 py-2 transition"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-green-600 text-white py-3 rounded-xl font-semibold hover:bg-green-700 transition disabled:opacity-50"
          >
            {loading ? "Searching..." : "Fetch Patient Info"}
          </button>
        </form>

        {/* Display Patient Info */}
        {patient && (
          <div className="bg-yellow-100 border border-green-400 rounded-xl p-4 mb-4 shadow-sm">
            <h2 className="text-xl font-semibold mb-2">{patient.name}</h2>
            <p><strong>Hospital No:</strong> {patient.hospitalNo}</p>
            <p><strong>Age / Sex:</strong> {patient.age} / {patient.sex}</p>
            <p><strong>Religion / Tribe:</strong> {patient.religion} / {patient.tribe}</p>
            <p><strong>Address:</strong> {patient.barangay}, {patient.municipality}, {patient.province}</p>
            <p><strong>Diagnosis:</strong> {patient.diagnosis}</p>
          </div>
        )}

        {/* Discharge Button */}
        {patient && (
          <button
            onClick={handleDischarge}
            disabled={loading}
            className="bg-red-600 text-white py-3 rounded-xl font-semibold hover:bg-red-700 transition disabled:opacity-50 w-full"
          >
            {loading ? "Processing..." : "Discharge Patient"}
          </button>
        )}
      </div>

      {/* Animation style */}
      <style jsx>{`
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(0.85); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-scaleIn { animation: scaleIn 0.25s ease-out; }
      `}</style>
    </main>
  );
}
