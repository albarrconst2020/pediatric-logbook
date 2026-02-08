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
import dayjs from "dayjs";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface Patient {
  admittedAt: Timestamp;
  dischargedAt?: Timestamp;
}

export default function LOSDistribution() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any>(null);

  useEffect(() => {
    async function fetchLOS() {
      setLoading(true);
      try {
        const snapshot = await getDocs(collection(db, "admissions"));
        const allPatients: Patient[] = snapshot.docs.map(doc => doc.data() as Patient);
        setPatients(allPatients);

        // Calculate length of stay in days
        const losList: number[] = allPatients
          .filter(p => p.dischargedAt)
          .map(p =>
            dayjs(p.dischargedAt!.toDate()).diff(dayjs(p.admittedAt.toDate()), "day")
          );

        // Create bins: 0-1, 2-3, 4-5, 6-7, 8-10, 11-14, 15+
        const bins = {
          "0-1": 0,
          "2-3": 0,
          "4-5": 0,
          "6-7": 0,
          "8-10": 0,
          "11-14": 0,
          "15+": 0,
        };

        losList.forEach(los => {
          if (los <= 1) bins["0-1"]++;
          else if (los <= 3) bins["2-3"]++;
          else if (los <= 5) bins["4-5"]++;
          else if (los <= 7) bins["6-7"]++;
          else if (los <= 10) bins["8-10"]++;
          else if (los <= 14) bins["11-14"]++;
          else bins["15+"]++;
        });

        setChartData({
          labels: Object.keys(bins),
          datasets: [
            {
              label: "Number of Patients",
              data: Object.values(bins),
              backgroundColor: "rgba(245, 158, 11, 0.7)", // amber
              borderRadius: 8,
              hoverBackgroundColor: "rgba(245, 158, 11, 1)",
            },
          ],
        });
      } catch (error) {
        console.error("Failed to fetch LOS data:", error);
      }
      setLoading(false);
    }

    fetchLOS();
  }, []);

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-yellow-50 animate-pulse text-yellow-700 font-semibold text-lg">
        Loading LOS Distribution...
      </div>
    );

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-yellow-50 via-yellow-100 to-green-50">
      <h1 className="text-3xl font-extrabold mb-6 text-orange-600 drop-shadow-md">
        Length of Stay Distribution
      </h1>

      {chartData && (
        <div className="p-6 rounded-2xl bg-white/50 backdrop-blur-md border border-orange-200 shadow-lg transform transition hover:scale-105 flex justify-center">
          <div className="w-4/5 h-[500px]">
            <h2 className="text-xl font-semibold mb-4 text-orange-600 text-center">
              Number of Patients per LOS (days)
            </h2>
            <Bar
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: { mode: "index", intersect: false },
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    title: { display: true, text: "Patients", font: { weight: "bold" } },
                  },
                  x: {
                    title: { display: true, text: "Length of Stay (days)", font: { weight: "bold" } },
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
