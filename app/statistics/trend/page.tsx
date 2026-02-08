"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Line } from "react-chartjs-2";
import dayjs from "dayjs";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

interface Patient {
  admittedAt: Timestamp;
  dischargedAt?: Timestamp;
  status: "admitted" | "discharged";
}

export default function AdmissionsDischargesTrend() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any>(null);

  useEffect(() => {
    async function fetchTrend() {
      setLoading(true);
      try {
        const snapshot = await getDocs(collection(db, "admissions"));
        const allPatients: Patient[] = snapshot.docs.map(doc => doc.data() as Patient);
        setPatients(allPatients);

        const admissionsCount: Record<string, number> = {};
        const dischargesCount: Record<string, number> = {};

        allPatients.forEach(p => {
          const admitDate = dayjs(p.admittedAt.toDate()).format("YYYY-MM-DD");
          admissionsCount[admitDate] = (admissionsCount[admitDate] || 0) + 1;

          if (p.status === "discharged" && p.dischargedAt) {
            const dischargeDate = dayjs(p.dischargedAt.toDate()).format("YYYY-MM-DD");
            dischargesCount[dischargeDate] = (dischargesCount[dischargeDate] || 0) + 1;
          }
        });

        const allDates = Array.from(
          new Set([...Object.keys(admissionsCount), ...Object.keys(dischargesCount)])
        ).sort();

        setChartData({
          labels: allDates,
          datasets: [
            {
              label: "Admissions",
              data: allDates.map(date => admissionsCount[date] || 0),
              borderColor: "rgba(59, 130, 246, 0.8)",
              backgroundColor: "rgba(59, 130, 246, 0.3)",
              tension: 0.3,
              pointRadius: 5,
              pointHoverRadius: 7,
            },
            {
              label: "Discharges",
              data: allDates.map(date => dischargesCount[date] || 0),
              borderColor: "rgba(16, 185, 129, 0.8)",
              backgroundColor: "rgba(16, 185, 129, 0.3)",
              tension: 0.3,
              pointRadius: 5,
              pointHoverRadius: 7,
            },
          ],
        });
      } catch (error) {
        console.error("Failed to fetch trend data:", error);
      }
      setLoading(false);
    }

    fetchTrend();
  }, []);

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-green-50 animate-pulse text-green-700 font-semibold text-lg">
        Loading Admissions & Discharges Trend...
      </div>
    );

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-green-50 via-green-100 to-yellow-50">
      <h1 className="text-3xl font-extrabold mb-6 text-green-800 drop-shadow-md">
        Admissions vs Discharges Trend
      </h1>

      {chartData && (
        <div className="p-6 rounded-2xl bg-white/50 backdrop-blur-md border border-green-200 shadow-lg transform transition hover:scale-105 flex justify-center">
          <div className="w-4/5 h-[400px]">
            <h2 className="text-xl font-semibold mb-4 text-green-800 text-center">Daily Trend</h2>
            <Line
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false, // allows the chart to fit container size
                plugins: {
                  legend: { position: "top", labels: { font: { weight: "bold" } } },
                  tooltip: { mode: "index", intersect: false },
                },
                interaction: { mode: "nearest", axis: "x", intersect: false },
                scales: {
                  x: {
                    title: { display: true, text: "Date", font: { weight: "bold" } },
                  },
                  y: {
                    title: { display: true, text: "Number of Patients", font: { weight: "bold" } },
                    beginAtZero: true,
                    ticks: { stepSize: 1 },
                  },
                },
              }}
            />
          </div>
        </div>
      )}
    </main>
  );
}
