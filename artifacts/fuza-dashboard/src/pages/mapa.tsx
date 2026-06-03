import { useEffect, useState, useRef } from "react";
import { useGetClients, useGetFilterOptions } from "@workspace/api-client-react";
import { getGetClientsQueryKey, getGetFilterOptionsQueryKey } from "@workspace/api-client-react";
import type { ClientStatus } from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusBadge } from "@/components/StatusBadge";
import { Loader2, MapPin } from "lucide-react";
import { statusDotColor } from "@/components/StatusBadge";

// Leaflet dynamic import to avoid SSR issues
let L: typeof import("leaflet") | null = null;

const SAO_PAULO_CENTER: [number, number] = [-23.5505, -46.6333];

interface GeoCache {
  [address: string]: [number, number] | null;
}

const geoCache: GeoCache = {};

async function geocodeAddress(address: string): Promise<[number, number] | null> {
  if (geoCache[address] !== undefined) return geoCache[address];

  try {
    const encoded = encodeURIComponent(address + ", São Paulo, Brasil");
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=1`,
      { headers: { "Accept-Language": "pt-BR" } }
    );
    if (!res.ok) throw new Error("Geocode failed");
    const json = await res.json();
    if (json.length === 0) { geoCache[address] = null; return null; }
    const coords: [number, number] = [parseFloat(json[0].lat), parseFloat(json[0].lon)];
    geoCache[address] = coords;
    return coords;
  } catch {
    geoCache[address] = null;
    return null;
  }
}

function createColoredIcon(color: string) {
  if (!L) return undefined;
  return L.divIcon({
    className: "",
    html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,0.4)"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

export default function MapaPage() {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<import("leaflet").Map | null>(null);
  const markersRef = useRef<import("leaflet").Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [techFilter, setTechFilter] = useState("all");

  const { data: filters } = useGetFilterOptions({
    query: { queryKey: getGetFilterOptionsQueryKey() },
  });

  const params = {
    status: statusFilter !== "all" ? statusFilter : undefined,
  };

  const { data: clients, isLoading } = useGetClients(params, {
    query: { queryKey: getGetClientsQueryKey(params) },
  });

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    (async () => {
      L = await import("leaflet");
      await import("leaflet/dist/leaflet.css");

      if (!mapRef.current) return;

      const map = L.map(mapRef.current).setView(SAO_PAULO_CENTER, 12);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map);

      mapInstance.current = map;
      setMapReady(true);
    })();

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, []);

  // Add markers when clients load
  useEffect(() => {
    if (!mapReady || !mapInstance.current || !L || !clients) return;

    const map = mapInstance.current;

    // Clear existing markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const filtered = clients.filter((c) => techFilter === "all" || c.technician === techFilter);

    setGeocoding(true);
    let cancelled = false;

    (async () => {
      const batch = filtered.slice(0, 80); // limit for rate limits
      for (const client of batch) {
        if (cancelled || !client.address) continue;
        const coords = await geocodeAddress(client.address);
        if (cancelled || !coords || !L || !mapInstance.current) continue;

        const icon = createColoredIcon(statusDotColor(client.status));
        const marker = L.marker(coords, { icon })
          .addTo(mapInstance.current)
          .bindPopup(`
            <div style="min-width:180px">
              <strong style="font-size:13px">${client.clientName}</strong><br/>
              <span style="font-size:11px;color:#666">${client.technician || "—"}</span><br/>
              <span style="font-size:11px;margin-top:4px;display:block">
                Última manutenção: ${client.lastMaintenance ?? "—"}
              </span>
              <span style="font-size:11px">${client.status}</span>
            </div>
          `);
        markersRef.current.push(marker);
        // Small delay to avoid geocoding rate limits
        await new Promise((r) => setTimeout(r, 120));
      }
      if (!cancelled) setGeocoding(false);
    })();

    return () => { cancelled = true; };
  }, [mapReady, clients, techFilter]);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-border flex flex-wrap items-center gap-3 flex-shrink-0">
        <div>
          <h1 className="text-lg font-bold">Mapa de Clientes</h1>
        </div>
        <div className="flex gap-2 ml-auto flex-wrap">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 h-8 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              {["Em Dia", "Atenção", "Atrasado", "Urgente"].map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={techFilter} onValueChange={setTechFilter}>
            <SelectTrigger className="w-40 h-8 text-xs">
              <SelectValue placeholder="Técnico" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os técnicos</SelectItem>
              {(filters?.technicians ?? []).filter((t) => !!t.id).map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-xs">
          {["Em Dia", "Atenção", "Atrasado", "Urgente"].map((s) => (
            <div key={s} className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-full border border-white shadow" style={{ background: statusDotColor(s) }} />
              <span className="text-muted-foreground">{s}</span>
            </div>
          ))}
        </div>

        {geocoding && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Loader2 size={12} className="animate-spin" />
            Localizando clientes...
          </div>
        )}
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        {(isLoading) && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80">
            <Loader2 size={24} className="animate-spin text-muted-foreground" />
          </div>
        )}
        <div ref={mapRef} className="w-full h-full" data-testid="map-container" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      </div>
    </div>
  );
}
