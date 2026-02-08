"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface Patient {
  age?: number;
  diagnosis?: string;
  sex?: "Male" | "Female";
  admittedAt?: Timestamp;
  dischargedAt?: Timestamp;
  status?: "admitted" | "discharged";
}

type TimeRange = "week" | "month" | "year";

export default function TopDiagnosesByAge() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [lastYearPatients, setLastYearPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any>(null);
  const [summarySentence, setSummarySentence] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRange>("week");
  const [compareLastYear, setCompareLastYear] = useState(false);

  // Filters
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [filterDiagnosis, setFilterDiagnosis] = useState<string>("All");
  const [filterSex, setFilterSex] = useState<string>("All");
  const [filterAge, setFilterAge] = useState<string>("All");

  const ageGroups = [
    { label: "0-1", min: 0, max: 1 },
    { label: "2-5", min: 2, max: 5 },
    { label: "6-12", min: 6, max: 12 },
    { label: "13-18", min: 13, max: 18 },
    { label: "19+", min: 19, max: 200 },
  ];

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
    const all: Patient[] = snapshot.docs.map((doc) => doc.data() as Patient);

    // Extract diagnoses for dropdown
    const diagSet = new Set<string>();
    all.forEach((p) => p.diagnosis && diagSet.add(p.diagnosis));
    setDiagnoses(Array.from(diagSet));

    return all.filter((p) => {
      const admittedDate = p.admittedAt?.toDate();
      const dischargedDate = p.dischargedAt?.toDate();
      const age = p.age ?? 0;

      return (
        admittedDate &&
        dischargedDate &&
        admittedDate >= start &&
        dischargedDate <= end &&
        (filterDiagnosis === "All" || p.diagnosis === filterDiagnosis) &&
        (filterSex === "All" || p.sex === filterSex) &&
        (filterAge === "All" ||
          (filterAge === "0-1" && age <= 1) ||
          (filterAge === "2-5" && age >= 2 && age <= 5) ||
          (filterAge === "6-12" && age >= 6 && age <= 12) ||
          (filterAge === "13+" && age >= 13))
      );
    });
  }

  function groupByAgeDiagnosis(patients: Patient[]) {
    const ageGroupData: Record<string, Record<string, number>> = {};
    ageGroups.forEach((g) => (ageGroupData[g.label] = {}));

    patients.forEach((p) => {
      const age = p.age ?? 0;
      const group = ageGroups.find((g) => age >= g.min && age <= g.max);
      const diag = p.diagnosis || "Unknown";
      if (group) {
        ageGroupData[group.label][diag] = (ageGroupData[group.label][diag] || 0) + 1;
      }
    });

    // Top diagnoses (max 5 per group)
    const allDiagnoses = new Set<string>();
    Object.values(ageGroupData).forEach((group) => {
      const topDiags = Object.entries(group)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
      topDiags.forEach(([d]) => allDiagnoses.add(d));
    });

    const sortedDiagnoses = Array.from(allDiagnoses);

    const datasets = ageGroups.map((g, idx) => ({
      label: g.label,
      data: sortedDiagnoses.map((d) => ageGroupData[g.label][d] || 0),
      backgroundColor: `hsl(${idx * 60}, 70%, 50%)`,
    }));

    return { labels: sortedDiagnoses, datasets };
  }

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const { start, end } = getDateRange(timeRange);

      const current = await fetchPatients(start, end);
      setPatients(current);

      let ly: Patient[] = [];
      if (compareLastYear) {
        const { start: lyStart, end: lyEnd } = getLastYearRange(start, end);
        ly = await fetchPatients(lyStart, lyEnd);
        setLastYearPatients(ly);
      } else {
        setLastYearPatients([]);
      }

      const currentChart = groupByAgeDiagnosis(current);
      const lyChart = ly.length ? groupByAgeDiagnosis(ly) : null;

      setChartData(compareLastYear
        ? {
            labels: currentChart.labels,
            datasets: [
              ...currentChart.datasets,
              ...lyChart!.datasets.map((ds) => ({
                ...ds,
                backgroundColor: ds.backgroundColor.replace("50%)", "30%)"),
                label: ds.label + " (Last Year)",
              })),
            ],
          }
        : currentChart
      );

      // Summary
      const total = current.length;
      const prevTotal = ly.length;
      let summary = "";
      if (!compareLastYear) {
        summary = `Over the past ${current.length} patients were discharged. Top diagnoses are ${currentChart.labels.join(
          ", "
        )}.`;
      } else {
        const diff = total - prevTotal;
        const pct = prevTotal ? Math.round((diff / prevTotal) * 100) : 0;
        summary =
          diff >= 0
            ? `There were ${total} discharges, ${pct}% higher than same period last year.`
            : `There were ${total} discharges, ${Math.abs(pct)}% lower than same period last year.`;
      }

      setSummarySentence(summary);
      setLoading(false);
    }

    loadData();
  }, [timeRange, compareLastYear, filterDiagnosis, filterSex, filterAge]);

  if (loading)
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <main className="min-h-screen bg-green-50 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-green-700">Top Diagnoses by Age</h1>
        <div className="flex items-center gap-2">
          <img src="/logo1.png" alt="Hospital Logo" className="h-12 w-12 object-contain" />
          <span className="text-yellow-600 font-semibold text-lg">Pediatric Dashboard</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {[{ key: "week", label: "Last 7 Days" }, { key: "month", label: "Last 30 Days" }, { key: "year", label: "Last 12 Months" }].map((r) => (
          <button
            key={r.key}
            onClick={() => setTimeRange(r.key as TimeRange)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              timeRange === r.key ? "bg-yellow-400 text-green-900" : "bg-green-100 text-green-700 hover:bg-green-200"
            }`}
          >
            {r.label}
          </button>
        ))}

        <label className="flex items-center gap-2 ml-4 text-sm text-green-800">
          <input type="checkbox" checked={compareLastYear} onChange={() => setCompareLastYear(!compareLastYear)} />
          Compare with last year
        </label>

        {/* Diagnosis Filter */}
        <select value={filterDiagnosis} onChange={(e) => setFilterDiagnosis(e.target.value)} className="ml-4 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm">
          <option value="All">All Diagnoses</option>
          {diagnoses.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>

        {/* Sex Filter */}
        <select value={filterSex} onChange={(e) => setFilterSex(e.target.value)} className="ml-2 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm">
          <option value="All">All Sex</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </select>

        {/* Age Filter */}
        <select value={filterAge} onChange={(e) => setFilterAge(e.target.value)} className="ml-2 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm">
          <option value="All">All Ages</option>
          <option value="0-1">0–1</option>
          <option value="2-5">2–5</option>
          <option value="6-12">6–12</option>
          <option value="13+">13+</option>
        </select>
      </div>

      {/* Summary */}
      {summarySentence && <p className="text-green-800 mb-6 max-w-3xl">{summarySentence}</p>}

      {/* Quick Stats */}
      {chartData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
            <h2 className="text-sm font-medium text-green-700 mb-1">Total Patients</h2>
            <p className="text-3xl font-bold text-yellow-600">{patients.length}</p>
          </div>
          <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
            <h2 className="text-base font-semibold mb-3 text-green-800">Quick Insights</h2>
            <ul className="space-y-2 text-green-700 text-sm">
              <li>🧾 Top Diagnoses: <strong>{chartData.labels.join(", ")}</strong></li>
              <li>👶 Age Groups: <strong>{ageGroups.map(g => g.label).join(", ")}</strong></li>
            </ul>
          </div>
        </div>
      )}

      {/* Chart */}
      {chartData && (
        <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200 overflow-x-auto">
          <h2 className="text-base font-semibold mb-3 text-green-800">Top Diagnoses by Age Group</h2>
          <Bar
            data={chartData}
            options={{
              responsive: true,
              plugins: { legend: { position: "top" } },
              scales: { x: { stacked: false }, y: { beginAtZero: true } },
            }}
          />
        </div>
      )}
    </main>
  );
}
