"use client";

import { useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import provincesData from "@/data/provinces.json";

type Barangay = { name: string; lat: number; lng: number; cases: number };
type Municipality = { name: string; lat: number; lng: number; cases: number; barangays?: Barangay[] };
type Province = { name: string; lat: number; lng: number; cases: number; municipalities?: Municipality[] };

function ChangeView({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  map.setView(center, zoom);
  return null;
}

export default function PediatricMap() {
  const [selectedProvince, setSelectedProvince] = useState<Province | null>(null);
  const [selectedMunicipality, setSelectedMunicipality] = useState<Municipality | null>(null);

  return (
    <div>
      <MapContainer center={[7.8, 123.5]} zoom={7} style={{ height: "500px", width: "100%" }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />

        {!selectedProvince &&
          provincesData.map((province) => (
            <Marker
              key={province.name}
              position={[province.lat, province.lng]}
              eventHandlers={{ click: () => { setSelectedProvince(province); setSelectedMunicipality(null); } }}
            >
              <Popup>
                <strong>{province.name}</strong><br />Cases: {province.cases}
              </Popup>
            </Marker>
          ))}

        {selectedProvince &&
          selectedProvince.municipalities?.map((mun) => (
            <Marker
              key={mun.name}
              position={[mun.lat, mun.lng]}
              eventHandlers={{ click: () => { setSelectedMunicipality(mun); } }}
            >
              <Popup>
                <strong>{mun.name}</strong><br />Cases: {mun.cases}
              </Popup>
            </Marker>
          ))}

        {selectedProvince && <ChangeView center={[selectedProvince.lat, selectedProvince.lng]} zoom={9} />}
        {selectedMunicipality && <ChangeView center={[selectedMunicipality.lat, selectedMunicipality.lng]} zoom={12} />}
      </MapContainer>

      <div style={{ marginTop: "20px" }}>
        {!selectedProvince && <p>Select a province to see municipalities.</p>}
        {selectedProvince && !selectedMunicipality && (
          <p><strong>{selectedProvince.name}</strong> selected. Click a municipality to zoom in.</p>
        )}
        {selectedMunicipality && (
          <p><strong>{selectedMunicipality.name}</strong> selected.<br />Cases: {selectedMunicipality.cases}</p>
        )}
      </div>
    </div>
  );
}
