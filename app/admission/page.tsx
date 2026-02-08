"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { db } from "@/lib/firebase";
import ProtectedLayout from "../../components/ProtectedLayout";
import { roles } from "../../lib/role";

/* -----------------------------
   MAIN WRAPPER (ROLE PROTECTED)
-------------------------------- */
export default function AdmissionPageWrapper() {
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
      <AdmissionPage />
    </ProtectedLayout>
  );
}

/* -----------------------------
   ACTUAL ADMISSION PAGE
-------------------------------- */
function AdmissionPage() {
  const router = useRouter();

  const [hospitalNo, setHospitalNo] = useState("");
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    try {
      await addDoc(collection(db, "admissions"), {
        hospitalNo,
        name,
        age: Number(age),
        sex,
        diagnosis,
        admittedAt: serverTimestamp(),
      });

      alert("Patient admitted successfully ✅");
      router.push("/");
    } catch (error) {
      console.error(error);
      alert("Failed to admit patient ❌");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-green-100 p-6">
      <div className="max-w-xl mx-auto bg-white rounded-xl shadow-lg p-6">
        <h1 className="text-2xl font-bold text-green-800 mb-4">
          Pediatric Admission
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Hospital No."
            value={hospitalNo}
            onChange={(e) => setHospitalNo(e.target.value)}
            required
            className="w-full border rounded px-3 py-2"
          />

          <input
            type="text"
            placeholder="Patient Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full border rounded px-3 py-2"
          />

          <input
            type="number"
            placeholder="Age"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            required
            className="w-full border rounded px-3 py-2"
          />

          <select
            value={sex}
            onChange={(e) => setSex(e.target.value)}
            required
            className="w-full border rounded px-3 py-2"
          >
            <option value="">Select Sex</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>

          <input
            type="text"
            placeholder="Diagnosis"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            required
            className="w-full border rounded px-3 py-2"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-green-600 text-white py-2 rounded hover:bg-green-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Admit Patient"}
          </button>
        </form>
      </div>
    </main>
  );
}
