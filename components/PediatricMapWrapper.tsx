"use client";

import { useState, useEffect } from "react";
import provincesData from "@/data/provinces.json";

export default function PediatricMapWrapper() {
  const [MapComponent, setMapComponent] = useState<React.ComponentType | null>(null);

  useEffect(() => {
    // Dynamically import the map only on the client
    const loadMap = async () => {
      const leaflet = await import("./PediatricMap"); // your existing PediatricMap component
      setMapComponent(() => leaflet.default);
    };
    loadMap();
  }, []);

  if (!MapComponent) return <p>Loading map...</p>;

  return <MapComponent />;
}
