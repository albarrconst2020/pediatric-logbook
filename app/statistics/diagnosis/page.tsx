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
  admittedAt?: Timestamp;
  dischargedAt?: Timestamp;
  diagnosis?: string;
  sex?: "Male" | "Female";
  age?: number;
  status: "admitted" | "discharged";
}

type TimeRange = "week" | "month" | "year";

export default function DiagnosisDistribution() {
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

    // Extract distinct diagnoses for dropdown
    const diagSet = new Set<string>();
    all.forEach((p) => p.diagnosis && diagSet.add(p.diagnosis));
    setDiagnoses(Array.from(diagSet));

    return all.filter(
      (p) =>
        (p.status === "discharged" || p.status === "admitted") &&
        (!p.dischargedAt || p.dischargedAt.toDate() >= start) &&
        (!p.dischargedAt || p.dischargedAt.toDate() <= end) &&
        (filterDiagnosis === "All" || p.diagnosis === filterDiagnosis) &&
        (filterSex === "All" || p.sex === filterSex) &&
        (filterAge === "All" ||
          (filterAge === "0-1" && p.age! <= 1) ||
          (filterAge === "2-5" && p.age! >= 2 && p.age! <= 5) ||
          (filterAge === "6-12" && p.age! >= 6 && p.age! <= 12) ||
          (filterAge === "13+" && p.age! >= 13))
    );
  }

  function groupByDiagnosis(patients: Patient[]) {
    const counts: Record<string, number> = {};
    patients.forEach((p) => {
      const diag = p.diagnosis || "Unknown";
      counts[diag] = (counts[diag] || 0) + 1;
    });

    const sortedDiagnoses = Object.keys(counts).sort(
      (a, b) => counts[b] - counts[a]
    );

    return {
      labels: sortedDiagnoses,
      data: sortedDiagnoses.map((d) => counts[d]),
    };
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

      const currentSeries = groupByDiagnosis(current);
      const lySeries = ly.length ? groupByDiagnosis(ly) : null;

      setChartData({
        labels: currentSeries.labels,
        datasets: [
          {
            label: "Current Period",
            data: currentSeries.data,
            backgroundColor: "rgba(244, 63, 94, 0.7)", // pink/red
          },
          lySeries
            ? {
                label: "Same Period Last Year",
                data: lySeries.data,
                backgroundColor: "rgba(16, 185, 129, 0.5)",
              }
            : null,
        ].filter(Boolean),
      });

      const total = current.length;
      const prevTotal = ly.length;
      let summary = "";

      if (!compareLastYear) {
        const avg = currentSeries.data.length
          ? Math.round(total / currentSeries.data.length)
          : 0;
        const maxCount = currentSeries.data.length
          ? Math.max(...currentSeries.data)
          : 0;
        const mostCommonDiagnosis =
          maxCount && currentSeries.labels.length > 0
            ? currentSeries.labels[currentSeries.data.indexOf(maxCount)]
            : "N/A";
        summary = `In the selected period, there were ${total} pediatric patients. The most common diagnosis was ${mostCommonDiagnosis}, averaging ${avg} per diagnosis.`;
      } else {
        const diff = total - prevTotal;
        const pct = prevTotal ? Math.round((diff / prevTotal) * 100) : 0;
        summary =
          diff >= 0
            ? `There were ${total} patients, ${pct}% higher than the same period last year.`
            : `There were ${total} patients, ${Math.abs(
                pct
              )}% lower than the same period last year.`;
      }

      setSummarySentence(summary);
      setLoading(false);
    }

    loadData();
  }, [timeRange, compareLastYear, filterDiagnosis, filterSex, filterAge]);

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );

  return (
    <main className="min-h-screen bg-green-50 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-green-700">
          Diagnosis Distribution Report
        </h1>
        <div className="flex items-center gap-2">
          <img
            src="/logo1.png"
            alt="Hospital Logo"
            className="h-12 w-12 object-contain"
          />
          <span className="text-yellow-600 font-semibold text-lg">
            Pediatric Dashboard
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {[{ key: "week", label: "Last 7 Days" }, { key: "month", label: "Last 30 Days" }, { key: "year", label: "Last 12 Months" }].map(
          (r) => (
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
          )
        )}

        <label className="flex items-center gap-2 ml-4 text-sm text-green-800">
          <input
            type="checkbox"
            checked={compareLastYear}
            onChange={() => setCompareLastYear(!compareLastYear)}
          />
          Compare with last year
        </label>

        {/* Diagnosis Filter */}
        <select
          value={filterDiagnosis}
          onChange={(e) => setFilterDiagnosis(e.target.value)}
          className="ml-4 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm"
        >
          <option value="All">All Diagnoses</option>
          {diagnoses.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        {/* Sex Filter */}
        <select
          value={filterSex}
          onChange={(e) => setFilterSex(e.target.value)}
          className="ml-2 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm"
        >
          <option value="All">All Sex</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </select>

        {/* Age Filter */}
        <select
          value={filterAge}
          onChange={(e) => setFilterAge(e.target.value)}
          className="ml-2 p-2 rounded-lg border border-green-300 bg-white text-green-800 text-sm"
        >
          <option value="All">All Ages</option>
          <option value="0-1">0–1</option>
          <option value="2-5">2–5</option>
          <option value="6-12">6–12</option>
          <option value="13+">13+</option>
        </select>
      </div>

      {/* Summary */}
      {summarySentence && (
        <p className="text-green-800 mb-6 max-w-3xl">{summarySentence}</p>
      )}

      {/* Quick Stats */}
      {chartData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
            <h2 className="text-sm font-medium text-green-700 mb-1">
              Total Patients
            </h2>
            <p className="text-3xl font-bold text-yellow-600">{patients.length}</p>
          </div>
          <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
            <h2 className="text-base font-semibold mb-3 text-green-800">
              Quick Insights
            </h2>
            <ul className="space-y-2 text-green-700 text-sm">
              <li>
                🧪 Distinct Diagnoses: <strong>{chartData.labels.length}</strong>
              </li>
              <li>
                📈 Most common:{" "}
                <strong>
                  {chartData.labels.length > 0
                    ? chartData.labels[
                        chartData.datasets[0].data.indexOf(
                          Math.max(...chartData.datasets[0].data)
                        )
                      ]
                    : "N/A"}
                </strong>
              </li>
              <li>
                🧒 Average per diagnosis:{" "}
                <strong>
                  {chartData.labels.length > 0
                    ? Math.round(patients.length / chartData.labels.length)
                    : 0}
                </strong>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Chart */}
      {chartData && (
        <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
          <h2 className="text-base font-semibold mb-3 text-green-800">
            Diagnosis Distribution
          </h2>
          <div className="h-[400px]">
            <Bar
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: true } },
                indexAxis: "y",
              }}
            />
          </div>
        </div>
      )}
    </main>
  );
}
