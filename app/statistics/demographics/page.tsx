"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Pie } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

interface Patient {
  age: number;
  sex?: "Male" | "Female";
  tribe?: string;
  religion?: string;
  diagnosis?: string;
  admittedAt: Timestamp;
}

type TimeRange = "week" | "month" | "year";

export default function DemographicsReport() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [lastYearPatients, setLastYearPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [filterDiagnosis, setFilterDiagnosis] = useState<string>("All");
  const [filterSex, setFilterSex] = useState<string>("All");
  const [filterAge, setFilterAge] = useState<string>("All");

  const [timeRange, setTimeRange] = useState<TimeRange>("week");
  const [compareLastYear, setCompareLastYear] = useState(false);

  // Chart data
  const [sexData, setSexData] = useState<any>(null);
  const [ageData, setAgeData] = useState<any>(null);
  const [tribeData, setTribeData] = useState<any>(null);
  const [religionData, setReligionData] = useState<any>(null);

  // Summary
  const [summarySentence, setSummarySentence] = useState("");

  function getDateRange(range: TimeRange) {
    const end = new Date();
    const start = new Date();
    if (range === "week") start.setDate(end.getDate() - 6);
    if (range === "month") start.setDate(end.getDate() - 29);
    if (range === "year") start.setMonth(end.getMonth() - 11);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  function getLastYearRange(start: Date, end: Date) {
    const lyStart = new Date(start);
    const lyEnd = new Date(end);
    lyStart.setFullYear(start.getFullYear() - 1);
    lyEnd.setFullYear(end.getFullYear() - 1);
    return { start: lyStart, end: lyEnd };
  }

  async function fetchPatients(start: Date, end: Date) {
    const snapshot = await getDocs(collection(db, "admissions"));
    const all: Patient[] = snapshot.docs.map(doc => doc.data() as Patient);

    // Extract distinct diagnoses
    const diagSet = new Set<string>();
    all.forEach(p => p.diagnosis && diagSet.add(p.diagnosis));
    setDiagnoses(Array.from(diagSet));

    return all.filter(p => 
      p.admittedAt.toDate() >= start &&
      p.admittedAt.toDate() <= end &&
      (filterDiagnosis === "All" || p.diagnosis === filterDiagnosis) &&
      (filterSex === "All" || p.sex === filterSex) &&
      (filterAge === "All" || (
        (filterAge === "0-1" && p.age <= 1) ||
        (filterAge === "2-5" && p.age >= 2 && p.age <= 5) ||
        (filterAge === "6-12" && p.age >= 6 && p.age <= 12) ||
        (filterAge === "13+" && p.age >= 13)
      ))
    );
  }

  function generateCharts(data: Patient[]) {
    // Sex distribution
    const sexCounts: Record<string, number> = {};
    data.forEach(p => {
      const s = p.sex || "Unknown";
      sexCounts[s] = (sexCounts[s] || 0) + 1;
    });
    setSexData({
      labels: Object.keys(sexCounts),
      datasets: [
        {
          label: "Patients by Sex",
          data: Object.values(sexCounts),
          backgroundColor: ["#3b82f6", "#ec4899", "#9ca3af"],
        },
      ],
    });

    // Age distribution
    const ageGroups: Record<string, number> = {
      "0-1": 0,
      "2-5": 0,
      "6-12": 0,
      "13-18": 0,
      "19+": 0,
    };
    data.forEach(p => {
      const age = p.age || 0;
      if (age <= 1) ageGroups["0-1"]++;
      else if (age <= 5) ageGroups["2-5"]++;
      else if (age <= 12) ageGroups["6-12"]++;
      else if (age <= 18) ageGroups["13-18"]++;
      else ageGroups["19+"]++;
    });
    setAgeData({
      labels: Object.keys(ageGroups),
      datasets: [
        {
          label: "Patients by Age Group",
          data: Object.values(ageGroups),
          backgroundColor: "rgba(16, 185, 129, 0.7)",
        },
      ],
    });

    // Tribe distribution
    const tribeCounts: Record<string, number> = {};
    data.forEach(p => {
      const t = p.tribe || "Unknown";
      tribeCounts[t] = (tribeCounts[t] || 0) + 1;
    });
    setTribeData({
      labels: Object.keys(tribeCounts),
      datasets: [
        {
          label: "Patients by Tribe",
          data: Object.values(tribeCounts),
          backgroundColor: ["#f87171", "#60a5fa", "#fbbf24", "#34d399", "#a78bfa", "#f472b6"],
        },
      ],
    });

    // Religion distribution
    const religionCounts: Record<string, number> = {};
    data.forEach(p => {
      const r = p.religion || "Unknown";
      religionCounts[r] = (religionCounts[r] || 0) + 1;
    });
    setReligionData({
      labels: Object.keys(religionCounts),
      datasets: [
        {
          label: "Patients by Religion",
          data: Object.values(religionCounts),
          backgroundColor: ["#f87171", "#60a5fa", "#fbbf24", "#34d399", "#a78bfa", "#f472b6"],
        },
      ],
    });
  }

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const { start, end } = getDateRange(timeRange);

      // Current period
      const current = await fetchPatients(start, end);
      setPatients(current);

      // Last year comparison
      let ly: Patient[] = [];
      if (compareLastYear) {
        const { start: lyStart, end: lyEnd } = getLastYearRange(start, end);
        ly = await fetchPatients(lyStart, lyEnd);
        setLastYearPatients(ly);
      } else {
        setLastYearPatients([]);
      }

      generateCharts(current);

      // Summary sentence
      let summary = "";
      const total = current.length;
      const prevTotal = ly.length;
      if (!compareLastYear) {
        summary = `Over the selected period, there were ${total} pediatric admissions.`;
      } else {
        const diff = total - prevTotal;
        const pct = prevTotal ? Math.round((diff / prevTotal) * 100) : 0;
        summary = diff >= 0
          ? `There were ${total} admissions, ${pct}% higher than the same period last year.`
          : `There were ${total} admissions, ${Math.abs(pct)}% lower than the same period last year.`;
      }
      setSummarySentence(summary);

      setLoading(false);
    }

    loadData();
  }, [timeRange, compareLastYear, filterDiagnosis, filterSex, filterAge]);

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <main className="min-h-screen bg-green-50 p-6 flex flex-col items-center space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row items-center justify-center gap-4 mb-6">
        <h1 className="text-3xl font-bold text-green-700">Demographics Report</h1>
        <div className="flex items-center gap-2">
          <img src="/logo1.png" alt="Hospital Logo" className="h-12 w-12 object-contain" />
          <span className="text-yellow-600 font-semibold text-lg">Pediatric Dashboard</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap justify-center items-center gap-2 mb-4">
        {[{ key: "week", label: "Last 7 Days" }, { key: "month", label: "Last 30 Days" }, { key: "year", label: "Last 12 Months" }].map(r => (
          <button
            key={r.key}
            onClick={() => setTimeRange(r.key as TimeRange)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${timeRange === r.key ? "bg-yellow-400 text-green-900" : "bg-green-100 text-green-700 hover:bg-green-200"}`}
          >
            {r.label}
          </button>
        ))}

        <label className="flex items-center gap-2 ml-4 text-sm text-green-800">
          <input type="checkbox" checked={compareLastYear} onChange={() => setCompareLastYear(!compareLastYear)} />
          Compare with last year
        </label>

        <select value={filterDiagnosis} onChange={e => setFilterDiagnosis(e.target.value)} className="ml-2 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm">
          <option value="All">All Diagnoses</option>
          {diagnoses.map(d => <option key={d} value={d}>{d}</option>)}
        </select>

        <select value={filterSex} onChange={e => setFilterSex(e.target.value)} className="ml-2 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm">
          <option value="All">All Sex</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </select>

        <select value={filterAge} onChange={e => setFilterAge(e.target.value)} className="ml-2 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm">
          <option value="All">All Ages</option>
          <option value="0-1">0–1</option>
          <option value="2-5">2–5</option>
          <option value="6-12">6–12</option>
          <option value="13+">13+</option>
        </select>
      </div>

      {/* Summary */}
      {summarySentence && <p className="text-green-800 mb-6 max-w-3xl text-center">{summarySentence}</p>}

      {/* Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 justify-center w-full max-w-4xl">
        <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200 text-center">
          <h2 className="text-sm font-medium text-green-700 mb-1">Total Patients</h2>
          <p className="text-3xl font-bold text-yellow-600">{patients.length}</p>
        </div>
        <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200 text-center">
          <h2 className="text-base font-semibold mb-3 text-green-800">Quick Insights</h2>
          <ul className="space-y-2 text-green-700 text-sm">
            <li>🧒 Age groups: <strong>{ageData?.labels.join(", ")}</strong></li>
            <li>📊 Diagnoses: <strong>{diagnoses.join(", ") || "N/A"}</strong></li>
            <li>⚧ Sex distribution: <strong>{sexData?.labels.join(", ")}</strong></li>
          </ul>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 justify-center w-full max-w-5xl">
        {sexData && (
          <div className="bg-green-100 p-4 rounded-xl shadow border border-green-200 flex flex-col items-center">
            <h2 className="text-base font-semibold mb-2 text-green-800 text-center">Sex Distribution</h2>
            <div className="h-64 w-full flex justify-center items-center">
              <Pie data={sexData} />
            </div>
          </div>
        )}

        {ageData && (
          <div className="bg-green-100 p-4 rounded-xl shadow border border-green-200 flex flex-col items-center">
            <h2 className="text-base font-semibold mb-2 text-green-800 text-center">Age Distribution</h2>
            <div className="h-64 w-full flex justify-center items-center">
              <Bar data={ageData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
            </div>
          </div>
        )}

        {tribeData && (
          <div className="bg-green-100 p-4 rounded-xl shadow border border-green-200 flex flex-col items-center">
            <h2 className="text-base font-semibold mb-2 text-green-800 text-center">Tribe Distribution</h2>
            <div className="h-64 w-full flex justify-center items-center">
              <Pie data={tribeData} />
            </div>
          </div>
        )}

        {religionData && (
          <div className="bg-green-100 p-4 rounded-xl shadow border border-green-200 flex flex-col items-center">
            <h2 className="text-base font-semibold mb-2 text-green-800 text-center">Religion Distribution</h2>
            <div className="h-64 w-full flex justify-center items-center">
              <Pie data={religionData} />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
