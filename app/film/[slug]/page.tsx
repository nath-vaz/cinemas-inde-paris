import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadData, type Seance } from "@/lib/data";
import { directorsOf } from "@/lib/directors";
import { dayLong } from "@/lib/format";
import { Poster, TimePill } from "../../ui";

type Props = { params: Promise<{ slug: string }> };

// Tout est pré-généré au build : un identifiant inconnu renvoie 404 sans lire les données au runtime.
export const dynamicParams = false;

export function generateStaticParams() {
  return loadData().films.map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const film = loadData().films.find((f) => f.slug === slug);
  return { title: film ? `${film.title} — séances à Paris | Les Indés` : "Film introuvable" };
}

export default async function FilmPage({ params }: Props) {
  const { slug } = await params;
  const { films, seances, cinemas } = loadData();
  const film = films.find((f) => f.slug === slug);
  if (!film) notFound();

  const name = new Map(cinemas.map((c) => [c.id, c.name]));
  // jour → cinéma → séances
  const byDay = new Map<string, Map<string, Seance[]>>();
  for (const s of seances.filter((s) => s.filmSlug === slug)) {
    const day = s.startsAt.slice(0, 10);
    const venues = byDay.get(day) ?? new Map<string, Seance[]>();
    venues.set(s.cinemaId, [...(venues.get(s.cinemaId) ?? []), s]);
    byDay.set(day, venues);
  }
  const venueCount = new Set(seances.filter((s) => s.filmSlug === slug).map((s) => s.cinemaId)).size;

  return (
    <main id="contenu" className="wrap">
      <Link href="/" className="back">← Toutes les séances</Link>
      <div className="hero">
        <Poster film={film} />
        <div>
          <h1>{film.title}</h1>
          {film.originalTitle && <p><em>{film.originalTitle}</em></p>}
          {film.director && (
            <p>
              Un film de{" "}
              {directorsOf(film).map((d, i, all) => (
                <span key={d.name}>
                  {d.slug ? <Link href={`/realisateur/${d.slug}`} className="director-link">{d.name}</Link> : d.name}
                  {i < all.length - 2 ? ", " : i === all.length - 2 ? " et " : ""}
                </span>
              ))}
              {film.year ? ` (${film.year})` : ""}
            </p>
          )}
          {(film.runtime || film.genres.length > 0 || film.countries.length > 0) && (
            <p>
              {[
                film.runtime && `${Math.floor(film.runtime / 60)}h${String(film.runtime % 60).padStart(2, "0")}`,
                film.genres.join(", "),
                film.countries.join(", "),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          <p>Dans {venueCount} cinéma{venueCount > 1 ? "s" : ""}</p>
        </div>
      </div>
      {film.cast.length > 0 && <p className="overview">Avec {film.cast.join(", ")}</p>}
      {film.synopsis && <p className="overview">{film.synopsis}</p>}

      {[...byDay.entries()].map(([day, venues]) => (
        <section key={day}>
          <h2 className="section-day">{dayLong(day)}</h2>
          {[...venues.entries()].map(([cinemaId, list]) => (
            <div className="row" key={cinemaId}>
              <Link href={`/cinema/${cinemaId}`} className="row-label">{name.get(cinemaId)}</Link>
              <div className="times">{list.map((s, i) => <TimePill key={i} s={s} label={`${film.title}, ${name.get(cinemaId)}`} />)}</div>
            </div>
          ))}
        </section>
      ))}
    </main>
  );
}
