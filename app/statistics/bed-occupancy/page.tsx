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

const TOTAL_BEDS = 20; // Set your ward’s total bed count here

export default function BedOccupancyReport() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<any>(null);

  useEffect(() => {
    async function fetchBedOccupancy() {
      setLoading(true);
      try {
        const snapshot = await getDocs(collection(db, "admissions"));
        const allPatients: Patient[] = snapshot.docs.map(doc => doc.data() as Patient);
        setPatients(allPatients);

        const occupancy: Record<string, number> = {};

        allPatients.forEach(p => {
          const admitMonth = dayjs(p.admittedAt.toDate()).format("YYYY-MM");
          const dischargeMonth = p.dischargedAt ? dayjs(p.dischargedAt.toDate()).format("YYYY-MM") : null;

          if (!occupancy[admitMonth]) occupancy[admitMonth] = 0;
          occupancy[admitMonth] += 1;

          if (dischargeMonth && dischargeMonth !== admitMonth) {
            if (!occupancy[dischargeMonth]) occupancy[dischargeMonth] = 0;
            occupancy[dischargeMonth] -= 1;
          }
        });

        const sortedMonths = Object.keys(occupancy).sort();

        setChartData({
          labels: sortedMonths,
          datasets: [
            {
              label: "% Bed Occupancy",
              data: sortedMonths.map(m => Math.min((occupancy[m] / TOTAL_BEDS) * 100, 100)),
              backgroundColor: "rgba(34,197,94,0.7)", // green
              borderRadius: 6,
            },
          ],
        });
      } catch (error) {
        console.error("Failed to fetch bed occupancy:", error);
      }
      setLoading(false);
    }

    fetchBedOccupancy();
  }, []);

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-green-50 animate-pulse text-green-700 font-semibold text-lg">
        Loading Bed Occupancy Report...
      </div>
    );

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-green-50 via-green-100 to-yellow-50">
      <h1 className="text-3xl font-extrabold mb-6 text-green-800 drop-shadow-md">
        Monthly Bed Occupancy Report
      </h1>

      {chartData && (
        <div className="p-6 rounded-2xl bg-white/50 backdrop-blur-md border border-green-200 shadow-lg transform transition hover:scale-105">
          <h2 className="text-xl font-semibold mb-4 text-green-800">
            Occupancy Percentage per Month
          </h2>
          <div className="h-[300px]">
            <Bar
              data={chartData}
              options={{
                responsive: true,
                plugins: {
                  legend: { display: true },
                  tooltip: { enabled: true },
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                      callback: (value) => `${value}%`,
                    },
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
