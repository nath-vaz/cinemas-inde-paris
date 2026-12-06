import type { Metadata } from "next";
import Link from "next/link";
import { loadData } from "@/lib/data";

export const metadata: Metadata = { title: "Les cinémas | Les Indés" };

export default function CinemasPage() {
  const { cinemas, seances } = loadData();
  const count = (id: string) => seances.filter((s) => s.cinemaId === id).length;
  const sorted = [...cinemas].sort((a, b) => parseInt(a.arrondissement) - parseInt(b.arrondissement));

  return (
    <main id="contenu" className="wrap">
      <h1 className="day-title">Les cinémas</h1>
      <p className="summary">{cinemas.length} salles suivies pour l’instant. D’autres arrivent.</p>
      <div className="cinemas-grid">
        {sorted.map((c) => (
          <Link key={c.id} href={`/cinema/${c.id}`} className="cinema-card">
            <h2>{c.name}</h2>
            <p>{c.address}, {c.arrondissement}</p>
            <p>{count(c.id)} séances à venir</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
