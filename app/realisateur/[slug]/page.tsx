import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allDirectors, getDirector } from "@/lib/directors";
import { Poster } from "../../ui";

type Props = { params: Promise<{ slug: string }> };

// Tout est pré-généré au build : un identifiant inconnu renvoie 404 sans lire les données au runtime.
export const dynamicParams = false;

export function generateStaticParams() {
  return allDirectors().map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const d = getDirector(slug);
  return { title: d ? `${d.name} — filmographie | Les Indés` : "Réalisateur introuvable" };
}

export default async function DirectorPage({ params }: Props) {
  const { slug } = await params;
  const d = getDirector(slug);
  if (!d) notFound();

  const lifespan = d.birthYear ? `${d.birthYear}${d.deathYear ? ` – ${d.deathYear}` : ""}` : null;

  return (
    <main id="contenu" className="wrap">
      <Link href="/" className="back">← Toutes les séances</Link>

      <div className="hero director-hero">
        {d.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="poster director-photo" src={d.photo} alt="" referrerPolicy="no-referrer" />
        ) : (
          <div className="poster poster-empty director-photo" aria-hidden="true">{d.name.charAt(0)}</div>
        )}
        <div>
          <p className="credit director-kicker">Réalisation</p>
          <h1>{d.name}</h1>
          {(lifespan || d.description) && <p>{[lifespan, d.description].filter(Boolean).join(" · ")}</p>}
        </div>
      </div>

      {d.bio && (
        <>
          <p className="overview" lang={d.bioLang ?? "fr"}>{d.bio}</p>
          <p className="source">
            {d.bioLang === "en" ? "Biographie en anglais, faute de page en français. " : ""}
            Source :{" "}
            {d.wikipediaUrl ? <a href={d.wikipediaUrl} target="_blank" rel="noopener noreferrer">Wikipédia</a> : "Wikipédia"}
            {" "}(CC BY-SA), filmographie :{" "}
            <a href={d.wikidataUrl} target="_blank" rel="noopener noreferrer">Wikidata</a>.
          </p>
        </>
      )}

      {d.showing.length > 0 && (
        <section>
          <h2 className="section-day">À l’affiche à Paris</h2>
          <ul className="films">
            {d.showing.map((f) => (
              <li className="film" key={f.slug}>
                <Link href={`/film/${f.slug}`} aria-hidden="true" tabIndex={-1}><Poster film={f} /></Link>
                <div>
                  <h3 className="film-title"><Link href={`/film/${f.slug}`}>{f.title}</Link></h3>
                  <p className="film-meta">{[f.year, f.runtime && `${Math.floor(f.runtime / 60)}h${String(f.runtime % 60).padStart(2, "0")}`].filter(Boolean).join(" · ")}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {d.works.length > 0 && (
        <section>
          <h2 className="section-day">Filmographie · {d.works.length} film{d.works.length > 1 ? "s" : ""}</h2>
          <ol className="filmography">
            {d.works.map((w, i) => (
              <li key={i} className={w.showingSlug ? "is-showing" : undefined}>
                <span className="fy">{w.year ?? "—"}</span>
                {w.showingSlug ? (
                  <Link href={`/film/${w.showingSlug}`}>{w.title}</Link>
                ) : (
                  <span>{w.title}</span>
                )}
                {w.showingSlug && <span className="tag"> à l’affiche</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
