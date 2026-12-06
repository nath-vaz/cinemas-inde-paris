import type { Metadata } from "next";
import { loadData } from "@/lib/data";
import { GEO } from "@/lib/geo";
import Carte, { type MapCinema, type MapSeance } from "./Carte";

export const metadata: Metadata = { title: "Carte des cinémas | Les Indés" };

export default function CartePage() {
  const { cinemas, seances, films } = loadData();
  const title = new Map(films.map((f) => [f.slug, f.title]));

  const mapCinemas: MapCinema[] = cinemas
    .filter((c) => GEO[c.id])
    .map((c) => ({ id: c.id, name: c.name, address: c.address, arrondissement: c.arrondissement, position: GEO[c.id] }));
  // Seulement ce dont la carte a besoin, pour alléger la page.
  const mapSeances: MapSeance[] = seances.map((s) => ({
    cinemaId: s.cinemaId,
    filmSlug: s.filmSlug,
    title: title.get(s.filmSlug) ?? "",
    startsAt: s.startsAt,
    version: s.version,
    bookingUrl: s.bookingUrl,
  }));

  return <Carte cinemas={mapCinemas} seances={mapSeances} />;
}
