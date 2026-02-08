"use client";

import { useEffect, useState } from "react";
import ProtectedLayout from "../components/ProtectedLayout";
import Link from "next/link";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import pediatricDiagnoses from "@/data/pediatricDiagnoses.json";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { getAuth } from "firebase/auth";
import { roles } from "../lib/role";

interface Stats {
  totalAdmitted: number;
  admissionsToday: number;
  dischargesToday: number;
  capacityRatio: string;
  topDiagnosis: string[];
  topProvince: string;
  genderRatio: { male: number; female: number };
  ageRange: string;
  tribe: string;
  religion: string;
}

export default function Home() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [userRole, setUserRole] = useState<"fullAccess" | "limitedAccess" | null>(null);

  // ------------------ Fetch user role ------------------
  async function fetchUserRole() {
    const auth = getAuth();
    const currentUser = auth.currentUser;

    if (!currentUser) return "limitedAccess";

    try {
      // Try Firestore first
      const userDoc = await getDoc(doc(db, "users", currentUser.uid));
      if (userDoc.exists()) {
        const role = userDoc.data().role as "fullAccess" | "limitedAccess";
        return role;
      }

      // Fallback to roles.ts using email username
      const username = currentUser.email?.split("@")[0] || "";
      if (roles.fullAccess.includes(username)) return "fullAccess";
      if (roles.limitedAccess.includes(username)) return "limitedAccess";

      return "limitedAccess";
    } catch {
      return "limitedAccess";
    }
  }

  // ------------------ Fetch stats ------------------
  async function fetchStats() {
    const snapshot = await getDocs(collection(db, "admissions"));
    const data = snapshot.docs.map((doc) => doc.data());
    const today = new Date().toDateString();

    let totalAdmitted = 0;
    let admissionsToday = 0;
    let dischargesToday = 0;

    const diagnosisCount: Record<string, number> = {};
    const provinceCount: Record<string, number> = {};
    const tribeCount: Record<string, number> = {};
    const religionCount: Record<string, number> = {};
    const ageGroups: Record<string, number> = { "0–1": 0, "1–5": 0, "6–12": 0, "13–18": 0 };
    let male = 0;
    let female = 0;

    const getICD = (disease: string) => {
      const found = pediatricDiagnoses.find((d) =>
        d.name.toLowerCase().includes(disease.toLowerCase())
      );
      return found ? found.code : "-";
    };

    data.forEach((p: any) => {
      const admittedDate = p.admittedAt?.toDate ? p.admittedAt.toDate().toDateString() : null;
      const dischargedDate = p.dischargedAt?.toDate ? p.dischargedAt.toDate().toDateString() : null;

      if (p.status === "admitted") totalAdmitted++;
      if (admittedDate === today) admissionsToday++;
      if (dischargedDate === today) dischargesToday++;

      if (p.sex === "Male") male++;
      if (p.sex === "Female") female++;

      if (p.diagnosis) diagnosisCount[p.diagnosis] = (diagnosisCount[p.diagnosis] || 0) + 1;
      if (p.province) provinceCount[p.province] = (provinceCount[p.province] || 0) + 1;
      if (p.tribe) tribeCount[p.tribe] = (tribeCount[p.tribe] || 0) + 1;
      if (p.religion) religionCount[p.religion] = (religionCount[p.religion] || 0) + 1;

      const age = Number(p.age);
      if (age <= 1) ageGroups["0–1"]++;
      else if (age <= 5) ageGroups["1–5"]++;
      else if (age <= 12) ageGroups["6–12"]++;
      else ageGroups["13–18"]++;
    });

    const getTop1WithICD = (obj: Record<string, number>) =>
      Object.entries(obj)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 1)
        .map(([disease]) => `${disease} (${getICD(disease)})`);

    const getTop1 = (obj: Record<string, number>) =>
      Object.entries(obj)
        .sort((a, b) => b[1] - a[1])[0]?.[0] || "-";

    const capacity = 60;
    const capacityRatio = Math.round((totalAdmitted / capacity) * 100) + "%";

    setStats({
      totalAdmitted,
      admissionsToday,
      dischargesToday,
      capacityRatio,
      topDiagnosis: getTop1WithICD(diagnosisCount),
      topProvince: getTop1(provinceCount),
      genderRatio: { male, female },
      ageRange: getTop1(ageGroups),
      tribe: getTop1(tribeCount),
      religion: getTop1(religionCount),
    });
  }

  // ------------------ Init ------------------
  useEffect(() => {
    async function init() {
      const role = await fetchUserRole();
      setUserRole(role);
      await fetchStats();
    }
    init();
  }, []);

  if (!stats || userRole === null)
    return (
      <ProtectedLayout>
        <div className="min-h-screen flex items-center justify-center text-green-800 font-semibold text-lg">
          Loading today’s pediatric stats...
        </div>
      </ProtectedLayout>
    );

  const genderData = [
    { name: "Male", value: stats.genderRatio.male },
    { name: "Female", value: stats.genderRatio.female },
  ];
  const COLORS = ["#A8E6CF", "#FFD3B6"];

  // ------------------ Render ------------------
  return (
    <ProtectedLayout>
      <main className="relative min-h-screen bg-gradient-to-b from-green-50 to-yellow-50 overflow-hidden p-6">
        {/* Fun Background */}
        <div className="absolute inset-0 bg-[url('/clouds.png')] bg-no-repeat bg-[length:200%] animate-[float_60s_linear_infinite] opacity-20 pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto mt-10 space-y-10">
          {/* Title */}
          <h1 className="text-3xl md:text-4xl font-extrabold text-green-800 text-center mb-8 tracking-wide">
            Today’s Pediatric Situation
          </h1>

          {/* 5x2 Grid */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
            <StatCard title="Total Admitted" value={stats.totalAdmitted} icon="🧸" color="green" />
            <StatCard title="Admissions Today" value={stats.admissionsToday} icon="📝" color="green" />
            <StatCard title="Discharges Today" value={stats.dischargesToday} icon="🏥" color="blue" />
            <StatCard title="Capacity Ratio" value={stats.capacityRatio} icon="📊" color="yellow" />
            <StatCard title="Top Diagnoses" value={stats.topDiagnosis.join(", ")} icon="💉" color="red" truncate />
            <StatCard title="Top Province" value={stats.topProvince} icon="📍" color="purple" />
            <GenderPieChart data={genderData} colors={COLORS} />
            <StatCard title="Age Range" value={stats.ageRange} icon="👶" color="teal" />
            <StatCard title="Prevailing Tribe" value={stats.tribe} icon="🛖" color="orange" />
            <StatCard title="Prevailing Religion" value={stats.religion} icon="⛪" color="pink" />
          </div>

          {/* Situation Report */}
          <div className="mt-10 bg-white/50 backdrop-blur-md p-6 rounded-2xl shadow-lg">
            <p className="text-gray-800 text-lg leading-relaxed text-center font-medium">
              As of today, the pediatric ward is operating at{" "}
              <span className="font-bold text-green-700">{stats.capacityRatio}</span> capacity
              with <span className="font-bold text-green-700">{stats.totalAdmitted}</span> patients.
              Most common conditions are{" "}
              <span className="font-bold text-red-600">{stats.topDiagnosis.join(", ")}</span> for children aged{" "}
              <span className="font-bold text-teal-700">{stats.ageRange}</span>.
              Majority are from{" "}
              <span className="font-bold text-purple-700">{stats.topProvince}</span> with a male/female ratio of{" "}
              <span className="font-bold text-yellow-700">{stats.genderRatio.male}/{stats.genderRatio.female}</span>.
            </p>
          </div>

          {/* Navigation Icons */}
          <div className="mt-10 flex flex-col md:flex-row justify-center items-center gap-6">
            {/* Only fullAccess can see Admission/Discharge */}
            {userRole === "fullAccess" && (
              <Link href="/admission">
                <CardButton icon="📝" label="Admission" color="green" />
              </Link>
            )}
            <Link href="/statistics">
              <CardButton icon="📊" label="Statistics" color="yellow" />
            </Link>
            {userRole === "fullAccess" && (
              <Link href="/discharge">
                <CardButton icon="🏥" label="Discharge" color="blue" />
              </Link>
            )}
          </div>
        </div>
      </main>
    </ProtectedLayout>
  );
}

// ------------------ Components ------------------

function StatCard({ title, value, icon, color, truncate }: any) {
  const bgMap: Record<string, string> = {
    green: "bg-green-100 text-green-800",
    blue: "bg-blue-100 text-blue-800",
    yellow: "bg-yellow-100 text-yellow-800",
    red: "bg-red-100 text-red-800",
    purple: "bg-purple-100 text-purple-800",
    teal: "bg-teal-100 text-teal-800",
    orange: "bg-orange-100 text-orange-800",
    pink: "bg-pink-100 text-pink-800",
  };
  return (
    <div className={`${bgMap[color]} rounded-2xl shadow-lg p-4 flex flex-col items-center justify-center hover:scale-105 transition-transform`}>
      <div className="text-3xl mb-2">{icon}</div>
      <h2 className="font-semibold text-sm mb-1">{title}</h2>
      <p className={`font-extrabold text-xl text-center ${truncate ? "truncate" : ""}`} title={value}>
        {value}
      </p>
    </div>
  );
}

function GenderPieChart({ data, colors }: { data: any[]; colors: string[] }) {
  return (
    <div className="bg-white/50 backdrop-blur-md p-4 rounded-2xl shadow-lg flex flex-col items-center justify-center">
      <h2 className="text-sm font-semibold text-gray-700 mb-2 text-center">Male / Female</h2>
      <div className="w-full h-36">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={40} outerRadius={60} label={({ name }) => name}>
              {data.map((entry, index) => (
                <Cell key={index} fill={colors[index % colors.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function CardButton({ icon, label, color }: { icon: string; label: string; color: string }) {
  const bgMap: Record<string, string> = {
    green: "bg-green-100 hover:bg-green-200 text-green-800",
    blue: "bg-blue-100 hover:bg-blue-200 text-blue-800",
    yellow: "bg-yellow-100 hover:bg-yellow-200 text-yellow-800",
  };
  return (
    <div className={`${bgMap[color]} rounded-2xl shadow-md p-6 flex flex-col items-center justify-center transition-transform hover:scale-105`}>
      <div className="text-4xl mb-2">{icon}</div>
      <p className="font-semibold">{label}</p>
    </div>
  );
}
