"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, Timestamp, query, where } from "firebase/firestore";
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
  admittedAt: Timestamp;
  dischargedAt?: Timestamp;
  status: "admitted" | "discharged";
}

type TimeRange = "week" | "month" | "year";

export default function AdmissionsReport() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [lastYearPatients, setLastYearPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any>(null);
  const [summarySentence, setSummarySentence] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRange>("week");
  const [compareLastYear, setCompareLastYear] = useState(false);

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
    const q = query(
      collection(db, "admissions"),
      where("admittedAt", ">=", Timestamp.fromDate(start)),
      where("admittedAt", "<=", Timestamp.fromDate(end))
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => doc.data() as Patient);
  }

  function groupByDate(data: Patient[]) {
    const counts: Record<string, number> = {};
    data.forEach((p) => {
      const date = p.admittedAt.toDate().toISOString().split("T")[0];
      counts[date] = (counts[date] || 0) + 1;
    });
    const sortedDates = Object.keys(counts).sort();
    return {
      labels: sortedDates,
      data: sortedDates.map((d) => counts[d]),
    };
  }

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const { start, end } = getDateRange(timeRange);
      const currentPatients = await fetchPatients(start, end);
      setPatients(currentPatients);

      let lyPatients: Patient[] = [];
      if (compareLastYear) {
        const { start: lyStart, end: lyEnd } = getLastYearRange(start, end);
        lyPatients = await fetchPatients(lyStart, lyEnd);
        setLastYearPatients(lyPatients);
      } else {
        setLastYearPatients([]);
      }

      const currentSeries = groupByDate(currentPatients);
      const lastYearSeries = lyPatients.length > 0 ? groupByDate(lyPatients) : null;

      setChartData({
        labels: currentSeries.labels,
        datasets: [
          {
            label: "Current Period",
            data: currentSeries.data,
            backgroundColor: "rgba(34,197,94,0.7)",
            borderRadius: 6,
          },
          lastYearSeries
            ? {
                label: "Same Period Last Year",
                data: lastYearSeries.data,
                backgroundColor: "rgba(132,204,22,0.4)",
                borderRadius: 6,
              }
            : null,
        ].filter(Boolean),
      });

      const total = currentPatients.length;
      const prevTotal = lyPatients.length;
      let summary = "";

      if (!compareLastYear) {
        const daysCovered = currentSeries.labels.length;
        const average = daysCovered ? Math.round(total / daysCovered) : total;
        const maxCount = Math.max(...currentSeries.data);
        const busiestDay =
          currentSeries.labels[currentSeries.data.indexOf(maxCount)];
        summary = `Over the past ${daysCovered} days, there were ${total} pediatric admissions, averaging ${average} per day. The busiest day was ${busiestDay}.`;
      } else {
        const diff = total - prevTotal;
        const pct = prevTotal ? Math.round((diff / prevTotal) * 100) : 0;
        summary =
          diff >= 0
            ? `There were ${total} admissions, ${pct}% higher than the same period last year.`
            : `There were ${total} admissions, ${Math.abs(pct)}% lower than the same period last year.`;
      }

      setSummarySentence(summary);
      setLoading(false);
    }

    loadData();
  }, [timeRange, compareLastYear]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-green-50 animate-pulse text-green-700 font-semibold text-lg">
        Loading Pediatric Admissions...
      </div>
    );
  }

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-green-50 via-green-100 to-yellow-50">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-extrabold text-green-800 drop-shadow-md">
          Admissions Report
        </h1>
        <div className="flex items-center gap-3">
          <img src="/logo1.png" alt="Logo" className="h-12 w-12 object-contain" />
          <span className="text-yellow-600 font-semibold text-lg">Pediatric Dashboard</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        {[
          { key: "week", label: "Last 7 Days" },
          { key: "month", label: "Last 30 Days" },
          { key: "year", label: "Last 12 Months" },
        ].map((r) => (
          <button
            key={r.key}
            onClick={() => setTimeRange(r.key as TimeRange)}
            className={`px-5 py-2 rounded-2xl text-sm font-medium transition-all duration-300 shadow-md ${
              timeRange === r.key
                ? "bg-yellow-400 text-green-900 shadow-lg"
                : "bg-white text-green-700 hover:bg-green-100 hover:scale-105"
            }`}
          >
            {r.label}
          </button>
        ))}

        <label className="flex items-center gap-2 ml-4 text-sm text-green-800 font-medium">
          <input
            type="checkbox"
            checked={compareLastYear}
            onChange={() => setCompareLastYear(!compareLastYear)}
            className="w-4 h-4 accent-green-500"
          />
          Compare with last year
        </label>
      </div>

      {/* Summary */}
      {summarySentence && (
        <div className="mb-6 p-4 rounded-xl bg-white/40 backdrop-blur-md border border-green-200 shadow-lg animate-fade-in">
          <p className="text-green-900 font-medium">{summarySentence}</p>
        </div>
      )}

      {/* Stats Cards */}
      {chartData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="p-6 rounded-2xl bg-white/40 backdrop-blur-md border border-green-200 shadow-lg transform transition hover:scale-105">
            <h2 className="text-sm font-semibold text-green-700 mb-2">Total Admissions</h2>
            <p className="text-3xl font-bold text-yellow-600">{patients.length}</p>
          </div>

          <div className="p-6 rounded-2xl bg-white/40 backdrop-blur-md border border-green-200 shadow-lg transform transition hover:scale-105">
            <h2 className="text-base font-semibold mb-3 text-green-800">Quick Insights</h2>
            <ul className="space-y-2 text-green-700 text-sm">
              <li>📅 Days covered: <strong>{chartData.labels.length}</strong></li>
              <li>📈 Busiest day: <strong>{chartData.labels[chartData.datasets[0].data.indexOf(Math.max(...chartData.datasets[0].data))]}</strong></li>
              <li>🧒 Average per day: <strong>{Math.round(patients.length / chartData.labels.length)}</strong></li>
            </ul>
          </div>
        </div>
      )}

      {/* Chart */}
      {chartData && (
        <div className="p-6 rounded-2xl bg-white/50 backdrop-blur-md border border-green-200 shadow-lg animate-fade-in transform transition hover:scale-105">
          <h2 className="text-base font-semibold mb-3 text-green-800">Admissions Trend</h2>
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
