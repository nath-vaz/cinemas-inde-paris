import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { Director } from "../src/directors";
import { directorKey, filmKey, loadData, splitDirectors, type Film } from "./data";

export type { Director };

/** Réalisateur affichable : fiche Wikidata/Wikipédia + films à l'affiche reliés. */
export interface DirectorView extends Director {
  slug: string;
  /** Filmographie, chaque film relié à sa page s'il est programmé. */
  works: { title: string; year: number | null; showingSlug: string | null }[];
  /** Films programmés en ce moment (même s'ils manquent dans Wikidata). */
  showing: Film[];
}

const slugOf = (name: string) => directorKey(name).replace(/ /g, "-");

let cache: { mtime: number; dataAt: string; byKey: Map<string, DirectorView> } | null = null;

function build(): Map<string, DirectorView> {
  const file = path.join(process.cwd(), "data", "directors.json");
  const data = loadData();
  const mtime = existsSync(file) ? statSync(file).mtimeMs : 0;
  if (cache && cache.mtime === mtime && cache.dataAt === data.generatedAt) return cache.byKey;

  const raw: Record<string, Director | null> = mtime ? JSON.parse(readFileSync(file, "utf8")) : {};

  const byKey = new Map<string, DirectorView>();
  for (const f of data.films) {
    for (const name of f.director ? splitDirectors(f.director) : []) {
      const key = directorKey(name);
      const d = raw[key];
      if (!d) continue;
      let view = byKey.get(key);
      if (!view) {
        view = { ...d, slug: slugOf(d.name), works: [], showing: [] };
        byKey.set(key, view);
      }
      if (!view.showing.includes(f)) view.showing.push(f);
    }
  }
  // Un titre de la filmographie n'est relié qu'à un film programmé du même réalisateur
  // (sinon « M » de Losey pointerait vers « M » de Fritz Lang).
  for (const view of byKey.values()) {
    const own = new Map<string, Film>();
    for (const f of view.showing) {
      own.set(filmKey(f.title), f);
      if (f.originalTitle) own.set(filmKey(f.originalTitle), f);
    }
    view.works = view.filmography.map((w) => ({ title: w.title, year: w.year, showingSlug: own.get(filmKey(w.title))?.slug ?? null }));
  }
  cache = { mtime, dataAt: data.generatedAt, byKey };
  return byKey;
}

export function allDirectors(): DirectorView[] {
  return [...build().values()];
}

export function getDirector(slug: string): DirectorView | undefined {
  return allDirectors().find((d) => d.slug === slug);
}

/** Les réalisateurs d'un film, avec le lien vers leur page quand une fiche existe. */
export function directorsOf(film: Film): { name: string; slug: string | null }[] {
  if (!film.director) return [];
  const map = build();
  return splitDirectors(film.director).map((name) => {
    const d = map.get(directorKey(name));
    return { name: d?.name ?? name, slug: d?.slug ?? null };
  });
}
