"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import dayjs from "dayjs";

interface Patient {
  hospitalNo: string;
  name: string;
  age: number;
  sex: string;
  barangay: string;
  municipality: string;
  province: string;
  diagnosis: string;
  admittedAt: Timestamp;
  dischargedAt?: Timestamp;
  status: "admitted" | "discharged";
}

export default function CurrentInpatients() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCurrent() {
      setLoading(true);
      try {
        const snapshot = await getDocs(collection(db, "admissions"));
        const allPatients: Patient[] = snapshot.docs.map((doc) => doc.data() as Patient);

        const admittedPatients = allPatients.filter((p) => p.status === "admitted");
        setPatients(admittedPatients);
      } catch (error) {
        console.error("Failed to fetch current inpatients:", error);
      }
      setLoading(false);
    }

    fetchCurrent();
  }, []);

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-green-50 animate-pulse text-green-700 font-semibold text-lg">
        Loading Current Inpatients...
      </div>
    );

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-green-50 via-green-100 to-yellow-50">
      <h1 className="text-3xl font-extrabold mb-6 text-green-800 drop-shadow-md">
        Current Inpatients
      </h1>

      {/* Total Admitted */}
      <div className="p-6 mb-6 rounded-2xl bg-white/50 backdrop-blur-md border border-green-200 shadow-lg transform transition hover:scale-105">
        <h2 className="text-xl font-semibold mb-2 text-green-700">Total Currently Admitted</h2>
        <p className="text-3xl font-bold text-yellow-600">{patients.length}</p>
      </div>

      {/* Patient Table */}
      <div className="p-6 rounded-2xl bg-white/50 backdrop-blur-md border border-green-200 shadow-lg overflow-x-auto">
        <h2 className="text-xl font-semibold mb-4 text-green-800">Patient List</h2>
        <table className="min-w-full border border-gray-300 text-center">
          <thead className="bg-green-100">
            <tr>
              <th className="px-4 py-2 border">Hospital No.</th>
              <th className="px-4 py-2 border">Name</th>
              <th className="px-4 py-2 border">Age</th>
              <th className="px-4 py-2 border">Sex</th>
              <th className="px-4 py-2 border">Barangay</th>
              <th className="px-4 py-2 border">Municipality</th>
              <th className="px-4 py-2 border">Province</th>
              <th className="px-4 py-2 border">Diagnosis</th>
              <th className="px-4 py-2 border">Admitted At</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((p, idx) => (
              <tr
                key={idx}
                className="border-b hover:bg-green-50 transition-colors duration-300"
              >
                <td className="px-4 py-2 border">{p.hospitalNo}</td>
                <td className="px-4 py-2 border">{p.name}</td>
                <td className="px-4 py-2 border">{p.age}</td>
                <td className="px-4 py-2 border">{p.sex}</td>
                <td className="px-4 py-2 border">{p.barangay}</td>
                <td className="px-4 py-2 border">{p.municipality}</td>
                <td className="px-4 py-2 border">{p.province}</td>
                <td className="px-4 py-2 border">{p.diagnosis}</td>
                <td className="px-4 py-2 border">
                  {dayjs(p.admittedAt.toDate()).format("YYYY-MM-DD HH:mm")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
