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
  Legend
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface Patient {
  admittedAt: Timestamp;
  dischargedAt?: Timestamp;
  status: "admitted" | "discharged";
}

type TimeRange = "week" | "month" | "year";

export default function DischargesReport() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [lastYearPatients, setLastYearPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any>(null);
  const [summarySentence, setSummarySentence] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRange>("week");
  const [compareLastYear, setCompareLastYear] = useState(false);

  // 🔹 Compute date range based on timeRange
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

  // 🔹 Fetch discharged patients in a given date range
  async function fetchDischarges(start: Date, end: Date) {
    const q = query(
      collection(db, "admissions"),
      where("dischargedAt", ">=", Timestamp.fromDate(start)),
      where("dischargedAt", "<=", Timestamp.fromDate(end))
    );
    const snapshot = await getDocs(q);
    const allPatients: Patient[] = snapshot.docs.map(doc => doc.data() as Patient);
    return allPatients.filter(p => p.status === "discharged" && p.dischargedAt);
  }

  // 🔹 Group patients by date
  function groupByDate(data: Patient[]) {
    const counts: Record<string, number> = {};
    data.forEach(p => {
      const date = p.dischargedAt!.toDate().toISOString().split("T")[0];
      counts[date] = (counts[date] || 0) + 1;
    });
    const sortedDates = Object.keys(counts).sort();
    return {
      labels: sortedDates,
      data: sortedDates.map(d => counts[d])
    };
  }

  // 🔹 Fetch & update data when timeRange or compareLastYear changes
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const { start, end } = getDateRange(timeRange);

      const currentPatients = await fetchDischarges(start, end);
      setPatients(currentPatients);

      let lyPatients: Patient[] = [];
      if (compareLastYear) {
        const { start: lyStart, end: lyEnd } = getLastYearRange(start, end);
        lyPatients = await fetchDischarges(lyStart, lyEnd);
        setLastYearPatients(lyPatients);
      } else {
        setLastYearPatients([]);
      }

      // 🔹 Prepare chart data
      const currentSeries = groupByDate(currentPatients);
      const lySeries = lyPatients.length ? groupByDate(lyPatients) : null;

      setChartData({
        labels: currentSeries.labels,
        datasets: [
          {
            label: "Current Period",
            data: currentSeries.data,
            backgroundColor: "rgba(253, 224, 71, 0.7)", // yellow
          },
          lySeries
            ? {
                label: "Same Period Last Year",
                data: lySeries.data,
                backgroundColor: "rgba(16, 185, 129, 0.5)", // green
              }
            : null,
        ].filter(Boolean),
      });

      // 🔹 Dynamic summary sentence
      const total = currentPatients.length;
      const prevTotal = lyPatients.length;
      let summary = "";

      if (!compareLastYear) {
        const daysCovered = currentSeries.labels.length;
        const average = daysCovered ? Math.round(total / daysCovered) : total;
        const maxCount = Math.max(...currentSeries.data);
        const busiestDay = currentSeries.labels[currentSeries.data.indexOf(maxCount)];
        summary = `Over the past ${daysCovered} days, there were ${total} pediatric discharges, averaging ${average} per day. The busiest day was ${busiestDay}.`;
      } else {
        const diff = total - prevTotal;
        const pct = prevTotal ? Math.round((diff / prevTotal) * 100) : 0;
        summary =
          diff >= 0
            ? `There were ${total} discharges, ${pct}% higher than the same period last year.`
            : `There were ${total} discharges, ${Math.abs(pct)}% lower than the same period last year.`;
      }

      setSummarySentence(summary);
      setLoading(false);
    }

    loadData();
  }, [timeRange, compareLastYear]);

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <main className="min-h-screen bg-green-50 p-6">
      {/* Header with Logo */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-green-700">Discharges Report</h1>
        <div className="flex items-center gap-2">
          <img src="/logo1.png" alt="Hospital Logo" className="h-12 w-12 object-contain" />
          <span className="text-yellow-600 font-semibold text-lg">Pediatric Dashboard</span>
        </div>
      </div>

      {/* Time range buttons + Compare toggle */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {[
          { key: "week", label: "Last 7 Days" },
          { key: "month", label: "Last 30 Days" },
          { key: "year", label: "Last 12 Months" }
        ].map(r => (
          <button
            key={r.key}
            onClick={() => setTimeRange(r.key as TimeRange)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              timeRange === r.key
                ? "bg-yellow-400 text-green-900"
                : "bg-green-100 text-green-700 hover:bg-green-200"
            }`}
          >
            {r.label}
          </button>
        ))}

        <label className="flex items-center gap-2 ml-4 text-sm text-green-800">
          <input
            type="checkbox"
            checked={compareLastYear}
            onChange={() => setCompareLastYear(!compareLastYear)}
          />
          Compare with last year
        </label>
      </div>

      {/* Summary Sentence */}
      {summarySentence && <p className="text-green-800 mb-6 max-w-3xl">{summarySentence}</p>}

      {/* Quick Stats Cards */}
      {chartData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Total Discharges */}
          <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
            <h2 className="text-sm font-medium text-green-700 mb-1">Total Discharges</h2>
            <p className="text-3xl font-bold text-yellow-600">{patients.length}</p>
          </div>

          {/* Quick Insights */}
          <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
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
        <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
          <h2 className="text-base font-semibold mb-3 text-green-800">Daily Discharges Trend</h2>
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
