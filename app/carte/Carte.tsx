"use client";

import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, Marker } from "leaflet";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { hour, nowInParis } from "@/lib/format";

export interface MapCinema {
  id: string;
  name: string;
  address: string;
  arrondissement: string;
  position: [number, number];
}
export interface MapSeance {
  cinemaId: string;
  filmSlug: string;
  title: string;
  startsAt: string;
  version: string | null;
  bookingUrl: string | null;
}

const NEXT_SHOWN = 6;

/**
 * Tuiles OpenStreetMap standard, désaturées en CSS (et inversées en thème sombre).
 * Leur politique d'usage vise un trafic modéré : pour la mise en ligne, prévoir un
 * fournisseur dédié (MapTiler, Stadia…) avec sa propre clé.
 */
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export default function Carte({ cinemas, seances }: { cinemas: MapCinema[]; seances: MapSeance[] }) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const [selected, setSelected] = useState<string | null>(null);
  const [now, setNow] = useState<{ day: string; time: string } | null>(null);
  useEffect(() => setNow(nowInParis()), []);

  // Séances à venir, par cinéma.
  const upcoming = useMemo(() => {
    const from = now ? `${now.day}T${now.time}` : "";
    const by = new Map<string, MapSeance[]>();
    for (const s of seances) {
      if (s.startsAt < from) continue;
      by.set(s.cinemaId, [...(by.get(s.cinemaId) ?? []), s]);
    }
    return by;
  }, [seances, now]);

  const upcomingCount = (id: string) => upcoming.get(id)?.length ?? 0;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !mapEl.current || mapRef.current) return;
      const map = L.map(mapEl.current, { zoomControl: true, scrollWheelZoom: true }).setView([48.858, 2.345], 13);
      L.tileLayer(TILES, {
        maxZoom: 19,
        className: "tiles",
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      for (const c of cinemas) {
        const icon = L.divIcon({
          className: "pin",
          html: `<span class="pin-dot" data-id="${c.id}"></span><span class="pin-label">${c.name}</span>`,
          // Zone de toucher de 44 px ; le point lumineux (10 px) reste centré dessus.
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        });
        const m = L.marker(c.position, { icon, title: c.name, keyboard: true }).addTo(map);
        m.on("click", () => setSelected(c.id));
        markers.current.set(c.id, m);
      }
      map.fitBounds(L.latLngBounds(cinemas.map((c) => c.position)), { padding: [30, 30] });
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markers.current.clear();
    };
  }, [cinemas]);

  // Mise en évidence du cinéma sélectionné.
  useEffect(() => {
    for (const [id, m] of markers.current) {
      m.getElement()?.classList.toggle("pin-active", id === selected);
      if (id === selected) m.setZIndexOffset(1000);
      else m.setZIndexOffset(0);
    }
    const c = cinemas.find((x) => x.id === selected);
    if (c && mapRef.current) mapRef.current.panTo(c.position, { animate: true });
  }, [selected, cinemas]);

  const sorted = useMemo(
    () => [...cinemas].sort((a, b) => parseInt(a.arrondissement) - parseInt(b.arrondissement) || a.name.localeCompare(b.name, "fr")),
    [cinemas],
  );
  const current = cinemas.find((c) => c.id === selected);
  const next = (selected && upcoming.get(selected)?.slice(0, NEXT_SHOWN)) || [];

  return (
    <main id="contenu" className="carte">
      <div className="carte-map" ref={mapEl} role="application" aria-label="Carte des cinémas" />
      <aside className="carte-side">
        {current ? (
          <div className="carte-detail">
            <button className="link-btn" onClick={() => setSelected(null)}>← Tous les cinémas</button>
            <h1>{current.name}</h1>
            <p className="summary">{current.address}, Paris {current.arrondissement}</p>
            <h2 className="filter-label">Prochaines séances</h2>
            {next.length === 0 && <p className="summary">Aucune séance publiée pour le moment.</p>}
            <ul className="next-list">
              {next.map((s, i) => (
                <li key={i}>
                  <span className="next-when">
                    {now && s.startsAt.startsWith(now.day) ? "" : `${s.startsAt.slice(8, 10)}/${s.startsAt.slice(5, 7)} `}
                    {hour(s.startsAt)}
                  </span>
                  <Link href={`/film/${s.filmSlug}`}>{s.title}</Link>
                  {s.version && <span className="v"> {s.version}</span>}
                </li>
              ))}
            </ul>
            <Link href={`/cinema/${current.id}`} className="chip">Tout le programme →</Link>
          </div>
        ) : (
          <>
            <h1 className="day-title">La carte</h1>
            <p className="summary">{cinemas.length} cinémas · touchez un point pour voir les prochaines séances</p>
            <ul className="carte-list">
              {sorted.map((c) => (
                <li key={c.id}>
                  <button onClick={() => setSelected(c.id)}>
                    <span className="arr-label">{c.arrondissement}</span>
                    <span className="carte-name">{c.name}</span>
                    <span className="carte-count">{now ? `${upcomingCount(c.id)} séances` : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </main>
  );
}
