import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadData, type Seance } from "@/lib/data";
import { dayLong } from "@/lib/format";
import { TimePill } from "../../ui";

type Props = { params: Promise<{ id: string }> };

// Tout est pré-généré au build : un identifiant inconnu renvoie 404 sans lire les données au runtime.
export const dynamicParams = false;

export function generateStaticParams() {
  return loadData().cinemas.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const cinema = loadData().cinemas.find((c) => c.id === id);
  return { title: cinema ? `${cinema.name} — programme | Les Indés` : "Cinéma introuvable" };
}

export default async function CinemaPage({ params }: Props) {
  const { id } = await params;
  const { cinemas, seances, films } = loadData();
  const cinema = cinemas.find((c) => c.id === id);
  if (!cinema) notFound();

  const title = new Map(films.map((f) => [f.slug, f.title]));
  // jour → film → séances
  const byDay = new Map<string, Map<string, Seance[]>>();
  for (const s of seances.filter((s) => s.cinemaId === id)) {
    const day = s.startsAt.slice(0, 10);
    const list = byDay.get(day) ?? new Map<string, Seance[]>();
    list.set(s.filmSlug, [...(list.get(s.filmSlug) ?? []), s]);
    byDay.set(day, list);
  }

  return (
    <main id="contenu" className="wrap">
      <Link href="/cinemas" className="back">← Tous les cinémas</Link>
      <div className="hero" style={{ gridTemplateColumns: "1fr" }}>
        <div>
          <h1>{cinema.name}</h1>
          <p>
            {cinema.address}, Paris {cinema.arrondissement} ·{" "}
            <a href={cinema.website} target="_blank" rel="noopener noreferrer">Site du cinéma ↗</a>
          </p>
        </div>
      </div>

      {byDay.size === 0 && <p className="empty">Aucune séance publiée pour le moment.</p>}
      {[...byDay.entries()].map(([day, list]) => (
        <section key={day}>
          <h2 className="section-day">{dayLong(day)}</h2>
          {[...list.entries()].map(([slug, items]) => (
            <div className="row" key={slug}>
              <Link href={`/film/${slug}`} className="row-label">{title.get(slug)}</Link>
              <div className="times">{items.map((s, i) => <TimePill key={i} s={s} label={`${title.get(slug)}, ${cinema.name}`} />)}</div>
            </div>
          ))}
        </section>
      ))}
    </main>
  );
}
