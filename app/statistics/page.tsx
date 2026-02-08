"use client";

import Link from "next/link";
import Image from "next/image";

export default function StatisticsDashboard() {
  const reports = [
    { title: "Admissions Report", href: "/statistics/admissions", imgSrc: "/icons/admissions1.png" },
    { title: "Discharges Report", href: "/statistics/discharges", imgSrc: "/icons/discharges1.png" },
    { title: "Average LOS", href: "/statistics/los", imgSrc: "/icons/los1.png" },
    { title: "Current Inpatients", href: "/statistics/current", imgSrc: "/icons/inpatients1.png" },
    { title: "Diagnosis Distribution", href: "/statistics/diagnosis", imgSrc: "/icons/diagnosis1.png" },
    { title: "Top Diagnoses by Age", href: "/statistics/age-diagnosis", imgSrc: "/icons/age-diagnosis1.png" },
    { title: "Demographics Report", href: "/statistics/demographics", imgSrc: "/icons/demographics1.png" },
    { title: "Monthly Bed Occupancy", href: "/statistics/bed-occupancy", imgSrc: "/icons/bed-occupancy1.png" },
    { title: "Admissions vs Discharges", href: "/statistics/trend", imgSrc: "/icons/trend1.png" },
    { title: "LOS Distribution", href: "/statistics/los-distribution", imgSrc: "/icons/los-distribution2.png" },
    { title: "Admissions Map", href: "/statistics/maps", imgSrc: "/icons/map1.png" },
  ];

  return (
    <main className="min-h-screen bg-gradient-to-b from-yellow-50 to-green-50 p-8 font-[ComicNeue]">
      {/* Logo */}
      <div className="flex justify-center mb-6">
        <div className="rounded-full p-2 bg-white shadow-lg">
          <Image
            src="/logo1.png"
            alt="Pediatric Logo"
            width={120}
            height={120}
            className="object-contain"
          />
        </div>
      </div>

      {/* Breadcrumb */}
      <nav className="mb-6 text-green-700 text-sm text-center">
        <Link href="/" className="hover:underline">Home</Link> / 
        <span className="ml-1 font-semibold text-green-900">Statistics</span>
      </nav>

      {/* Title */}
      <h1 className="text-4xl font-extrabold mb-10 text-center text-green-900">
        Pediatric Ward Statistics
      </h1>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 w-full max-w-6xl mx-auto">
        {reports.map((report, idx) => (
          <Link
            key={idx}
            href={report.href}
            className="relative flex flex-col items-center justify-center gap-4 p-6 rounded-3xl bg-white/70 backdrop-blur-md shadow-md hover:shadow-xl hover:scale-105 transition-transform duration-300 text-green-900"
          >
            {report.imgSrc && (
              <div className="relative w-40 h-36 p-2 bg-white/80 rounded-xl shadow-sm">
                <Image
                  src={report.imgSrc}
                  alt={report.title}
                  fill
                  className="object-contain"
                />
              </div>
            )}
            <span className="font-semibold text-lg text-center">{report.title}</span>
          </Link>
        ))}
      </div>

      {/* Footer Note */}
      <div className="mt-12 text-green-800 text-center text-sm">
        All reports update automatically with new patient data. Hover over cards to preview images and titles.
      </div>
    </main>
  );
}
