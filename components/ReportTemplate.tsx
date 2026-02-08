"use client";

import { useEffect, useState } from "react";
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

export type TimeRange = "week" | "month" | "year";

interface Patient {
  admittedAt?: any; // Timestamp from Firestore
  dischargedAt?: any;
  status: "admitted" | "discharged";
}

interface ReportTemplateProps {
  title: string;
  subtitle?: string;
  fetchData: (start: Date, end: Date) => Promise<Patient[]>;
  getDateFromPatient: (p: Patient) => Date; // function to extract the date for charting
  chartLabel: string;
  chartColor: string;
  compareLastYear?: boolean;
}

export default function ReportTemplate({
  title,
  subtitle,
  fetchData,
  getDateFromPatient,
  chartLabel,
  chartColor,
  compareLastYear: defaultCompare = true,
}: ReportTemplateProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [lastYearPatients, setLastYearPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any>(null);
  const [summarySentence, setSummarySentence] = useState("");

  const [timeRange, setTimeRange] = useState<TimeRange>("week");
  const [compareLastYear, setCompareLastYear] = useState(defaultCompare);

  // 🔹 Helper: compute start & end dates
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

  // 🔹 Group patients by date
  function groupByDate(data: Patient[]) {
    const counts: Record<string, number> = {};
    data.forEach((p) => {
      const date = getDateFromPatient(p).toISOString().split("T")[0];
      counts[date] = (counts[date] || 0) + 1;
    });
    const sortedDates = Object.keys(counts).sort();
    return {
      labels: sortedDates,
      data: sortedDates.map((d) => counts[d]),
    };
  }

  // 🔹 Load data
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const { start, end } = getDateRange(timeRange);

      const currentPatients = await fetchData(start, end);
      setPatients(currentPatients);

      let lyPatients: Patient[] = [];
      if (compareLastYear) {
        const { start: lyStart, end: lyEnd } = getLastYearRange(start, end);
        lyPatients = await fetchData(lyStart, lyEnd);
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
            label: chartLabel,
            data: currentSeries.data,
            backgroundColor: chartColor,
          },
          lastYearSeries
            ? {
                label: "Same Period Last Year",
                data: lastYearSeries.data,
                backgroundColor: "rgba(156, 163, 175, 0.5)",
              }
            : null,
        ].filter(Boolean),
      });

      // 🔹 Dynamic summary
      const total = currentPatients.length;
      const prevTotal = lyPatients.length;
      let summary = "";

      if (!compareLastYear || !lastYearSeries) {
        const daysCovered = currentSeries.labels.length;
        const average = daysCovered ? Math.round(total / daysCovered) : total;
        const maxCount = Math.max(...currentSeries.data);
        const busiestDay = currentSeries.labels[currentSeries.data.indexOf(maxCount)];
        summary = `Over the past ${daysCovered} days, there were ${total} ${chartLabel.toLowerCase()}, averaging ${average} per day. The busiest day was ${busiestDay}.`;
      } else {
        const diff = total - prevTotal;
        const pct = prevTotal ? Math.round((diff / prevTotal) * 100) : 0;
        summary =
          diff >= 0
            ? `There were ${total} ${chartLabel.toLowerCase()}, ${pct}% higher than the same period last year.`
            : `There were ${total} ${chartLabel.toLowerCase()}, ${Math.abs(pct)}% lower than the same period last year.`;
      }

      setSummarySentence(summary);
      setLoading(false);
    }

    loadData();
  }, [timeRange, compareLastYear, fetchData]);

  if (loading)
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <main className="min-h-screen bg-green-50 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-3xl font-bold text-green-700">{title}</h1>
        {subtitle && (
          <div className="flex items-center gap-2">
            <img src="/logo1.png" alt="Hospital Logo" className="h-12 w-12 object-contain" />
            <span className="text-yellow-600 font-semibold text-lg">{subtitle}</span>
          </div>
        )}
      </div>

      {/* Time range + compare */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {[
          { key: "week", label: "Last 7 Days" },
          { key: "month", label: "Last 30 Days" },
          { key: "year", label: "Last 12 Months" },
        ].map((r) => (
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

      {/* Summary sentence */}
      {summarySentence && <p className="text-green-800 mb-6 max-w-3xl">{summarySentence}</p>}

      {/* Quick Stats */}
      {chartData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
            <h2 className="text-sm font-medium text-green-700 mb-1">Total {chartLabel}</h2>
            <p className="text-3xl font-bold text-yellow-600">{patients.length}</p>
          </div>

          <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
            <h2 className="text-base font-semibold mb-3 text-green-800">Quick Insights</h2>
            <ul className="space-y-2 text-green-700 text-sm">
              <li>📅 Days covered: <strong>{chartData.labels.length}</strong></li>
              <li>
                📈 Busiest day:{" "}
                <strong>
                  {chartData.labels[chartData.datasets[0].data.indexOf(Math.max(...chartData.datasets[0].data))]}
                </strong>
              </li>
              <li>🧒 Average per day: <strong>{Math.round(patients.length / chartData.labels.length)}</strong></li>
            </ul>
          </div>
        </div>
      )}

      {/* Chart */}
      {chartData && (
        <div className="bg-green-100 p-6 rounded-xl shadow border border-green-200">
          <h2 className="text-base font-semibold mb-3 text-green-800">{chartLabel} Trend</h2>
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
