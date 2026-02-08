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
  Legend
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface Patient {
  admittedAt: Timestamp;
  dischargedAt?: Timestamp;
  status: "admitted" | "discharged";
  diagnosis?: string;
  sex?: "Male" | "Female";
  age?: number;
}

type TimeRange = "week" | "month" | "year";

export default function LOSReport() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [lastYearPatients, setLastYearPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any>(null);
  const [summarySentence, setSummarySentence] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRange>("week");
  const [compareLastYear, setCompareLastYear] = useState(false);

  // 🔹 Filters
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [filterDiagnosis, setFilterDiagnosis] = useState<string>("All");
  const [filterSex, setFilterSex] = useState<string>("All");
  const [filterAge, setFilterAge] = useState<string>("All");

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

  async function fetchDischargedPatients(start: Date, end: Date) {
    const snapshot = await getDocs(collection(db, "admissions"));
    const all: Patient[] = snapshot.docs.map(doc => doc.data() as Patient);

    // Extract distinct diagnoses for filter dropdown
    const diagSet = new Set<string>();
    all.forEach(p => p.diagnosis && diagSet.add(p.diagnosis));
    setDiagnoses(Array.from(diagSet));

    return all.filter(p => 
      p.status === "discharged" &&
      p.dischargedAt &&
      p.dischargedAt.toDate() >= start &&
      p.dischargedAt.toDate() <= end &&
      (filterDiagnosis === "All" || p.diagnosis === filterDiagnosis) &&
      (filterSex === "All" || p.sex === filterSex) &&
      (filterAge === "All" || (
        (filterAge === "0-1" && p.age! <= 1) ||
        (filterAge === "2-5" && p.age! >= 2 && p.age! <= 5) ||
        (filterAge === "6-12" && p.age! >= 6 && p.age! <= 12) ||
        (filterAge === "13+" && p.age! >= 13)
      ))
    );
  }

  function groupByLOS(patients: Patient[]) {
    const counts: Record<number, number> = {};
    patients.forEach(p => {
      const admitted = p.admittedAt.toDate();
      const discharged = p.dischargedAt!.toDate();
      const diff = Math.max(Math.round((discharged.getTime() - admitted.getTime()) / (1000*60*60*24)), 1);
      counts[diff] = (counts[diff] || 0) + 1;
    });
    const sortedDays = Object.keys(counts).map(d => parseInt(d)).sort((a,b)=>a-b);
    return {
      labels: sortedDays.map(d => `${d} day${d>1?'s':''}`),
      data: sortedDays.map(d => counts[d])
    };
  }

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const { start, end } = getDateRange(timeRange);

      const current = await fetchDischargedPatients(start, end);
      setPatients(current);

      let ly: Patient[] = [];
      if (compareLastYear) {
        const { start: lyStart, end: lyEnd } = getLastYearRange(start, end);
        ly = await fetchDischargedPatients(lyStart, lyEnd);
        setLastYearPatients(ly);
      } else {
        setLastYearPatients([]);
      }

      const currentSeries = groupByLOS(current);
      const lySeries = ly.length ? groupByLOS(ly) : null;

      setChartData({
        labels: currentSeries.labels,
        datasets: [
          {
            label: "Current Period",
            data: currentSeries.data,
            backgroundColor: "rgba(253, 224, 71, 0.7)",
          },
          lySeries ? {
            label: "Same Period Last Year",
            data: lySeries.data,
            backgroundColor: "rgba(16, 185, 129, 0.5)"
          } : null
        ].filter(Boolean),
      });

      const total = current.length;
      const prevTotal = ly.length;
      let summary = "";

      if (!compareLastYear) {
        const daysCovered = currentSeries.labels.length;
        const average = daysCovered ? Math.round(total / daysCovered) : 0;
        const maxCount = currentSeries.data.length ? Math.max(...currentSeries.data) : 0;
        const busiestDay = maxCount && currentSeries.labels.length > 0 ? currentSeries.labels[currentSeries.data.indexOf(maxCount)] : "N/A";
        summary = `Over the past ${daysCovered} days, there were ${total} pediatric discharges, averaging ${average} per day. The busiest day was ${busiestDay}.`;
      } else {
        const diff = total - prevTotal;
        const pct = prevTotal ? Math.round((diff / prevTotal)*100) : 0;
        summary = diff >= 0 
          ? `There were ${total} discharges, ${pct}% higher than the same period last year.`
          : `There were ${total} discharges, ${Math.abs(pct)}% lower than the same period last year.`;
      }

      setSummarySentence(summary);
      setLoading(false);
    }

    loadData();
  }, [timeRange, compareLastYear, filterDiagnosis, filterSex, filterAge]);

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <main className="min-h-screen bg-green-50 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-green-700">Length of Stay (LOS) Report</h1>
        <div className="flex items-center gap-2">
          <img src="/logo1.png" alt="Hospital Logo" className="h-12 w-12 object-contain" />
          <span className="text-yellow-600 font-semibold text-lg">Pediatric Dashboard</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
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

        {/* Diagnosis Filter */}
        <select value={filterDiagnosis} onChange={e => setFilterDiagnosis(e.target.value)} className="ml-4 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm">
          <option value="All">All Diagnoses</option>
          {diagnoses.map(d => <option key={d} value={d}>{d}</option>)}
        </select>

        {/* Sex Filter */}
        <select value={filterSex} onChange={e => setFilterSex(e.target.value)} className="ml-2 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm">
          <option value="All">All Sex</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </select>

        {/* Age Filter */}
        <select value={filterAge} onChange={e => setFilterAge(e.target.value)} className="ml-2 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm">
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
            <h2 className="text-sm font-medium text-green-700 mb-1">Total Discharges</h2>
            <p className="text-3xl font-bold text-yellow-600">{patients.length}</p>
          </div>
          <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
            <h2 className="text-base font-semibold mb-3 text-green-800">Quick Insights</h2>
            <ul className="space-y-2 text-green-700 text-sm">
              <li>📅 Days covered: <strong>{chartData.labels.length}</strong></li>
              <li>📈 Busiest day: <strong>{chartData.labels.length > 0 ? chartData.labels[chartData.datasets[0].data.indexOf(Math.max(...chartData.datasets[0].data))] : "N/A"}</strong></li>
              <li>🧒 Average per day: <strong>{chartData.labels.length > 0 ? Math.round(patients.length / chartData.labels.length) : 0}</strong></li>
            </ul>
          </div>
        </div>
      )}

      {/* Chart */}
      {chartData && (
        <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
          <h2 className="text-base font-semibold mb-3 text-green-800">LOS Distribution</h2>
          <div className="h-[300px]">
            <Bar
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: true } },
              }}
            />
          </div>
        </div>
      )}
    </main>
  );
}
