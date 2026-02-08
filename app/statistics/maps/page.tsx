"use client";

import PediatricMapWrapper from "@/components/PediatricMapWrapper";

export default function MapPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 via-yellow-50 to-green-100 p-6">
      <h1 className="text-3xl font-extrabold text-green-800 mb-6 drop-shadow-md text-center">
        Pediatric Statistics Dashboard Map
      </h1>

      <div className="p-6 rounded-2xl bg-white/50 backdrop-blur-md border border-green-200 shadow-lg transform transition hover:scale-105 flex justify-center">
        <div className="w-full h-[500px] md:w-4/5 md:h-[600px]">
          <PediatricMapWrapper />
        </div>
      </div>
    </main>
  );
}
