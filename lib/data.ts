import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { Cinema, FilmInfo, Showtime } from "../src/types";

export interface Film {
  slug: string;
  title: string;
  director: string | null;
  posterUrl: string | null;
  /** Croisés à partir des fiches publiées par les cinémas ; null ou vide si aucune ne le dit. */
  originalTitle: string | null;
  year: number | null;
  runtime: number | null;
  synopsis: string | null;
  genres: string[];
  countries: string[];
  cast: string[];
}

/** Séance prête pour l'affichage : rattachée à un film regroupé. */
export interface Seance {
  filmSlug: string;
  cinemaId: string;
  startsAt: string; // "2026-11-25T14:00", heure de Paris
  version: string | null;
  room: string | null;
  bookingUrl: string | null;
  notes: string[];
}

export interface SiteData {
  generatedAt: string;
  cinemas: Cinema[];
  films: Film[];
  seances: Seance[];
}

/** Clé de regroupement : sans accents, ponctuation, articles ni casse. */
export function filmKey(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’'`]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/^(le|la|les|l|the|un|une) /, "")
    .trim();
}

/** « Isabelle Ingold, VIVIANNE PERELMUTER » → deux noms. */
export function splitDirectors(s: string): string[] {
  return s.split(/\s*(?:,|&|\bet\b|\band\b)\s*/i).map((x) => x.trim()).filter((x) => x.length > 2);
}
export const directorKey = (name: string) => filmKey(name);

function slugify(s: string): string {
  return filmKey(s).replace(/ /g, "-") || "film";
}

/** Uniformise les mentions de version publiées par les cinémas. */
export function normalizeVersion(v: string | null): string | null {
  if (!v) return null;
  const u = v.toUpperCase();
  if (u.startsWith("VO")) return "VO";
  if (u === "VF" || u.startsWith("VF")) return "VF";
  return v;
}

/** Titre d'affichage : préfère une graphie en casse mixte à une graphie tout en capitales. */
function betterTitle(a: string, b: string): string {
  const shouting = (s: string) => s === s.toUpperCase();
  if (shouting(a) && !shouting(b)) return b;
  return a;
}

/** Retire les mentions techniques (4K, -12…) et les doublons ; « cineclub » → « Ciné-club ». */
function normalizeNotes(notes: string[]): string[] {
  const out: string[] = [];
  for (const n of notes) {
    if (/^(-?\d+|4K|2D)$/i.test(n)) continue;
    const clean = /^cin[ée][- ]?club$/i.test(n) ? "Ciné-club" : n;
    // « Ciné-club Pop & Psy » rend redondant un simple « Ciné-club ».
    if (out.some((o) => o.toLowerCase().startsWith(clean.toLowerCase()))) continue;
    for (let i = out.length - 1; i >= 0; i--) {
      if (clean.toLowerCase().startsWith(out[i].toLowerCase())) out.splice(i, 1);
    }
    out.push(clean);
  }
  return out;
}

const isStill =(url: string) => url.includes("/wp-content/uploads/");

// Cache invalidé quand data/showtimes.json change (nouvelle collecte).
let cache: { mtime: number; data: SiteData } | null = null;

export function loadData(): SiteData {
  const file = path.join(process.cwd(), "data", "showtimes.json");
  const mtime = statSync(file).mtimeMs;
  if (cache?.mtime === mtime) return cache.data;
  const raw = JSON.parse(readFileSync(file, "utf8")) as {
    generatedAt: string;
    cinemas: Cinema[];
    filmInfos?: { cinemaId: string; title: string; info: FilmInfo }[];
    showtimes: Showtime[];
  };

  const films = new Map<string, Film & { key: string }>();
  const seances: Seance[] = [];

  for (const s of raw.showtimes) {
    // « Clueless • Ciné-club Pop & Psy » : le titre d'un côté, l'événement de l'autre.
    // Le séparateur a toujours une espace d'un côté au moins, contrairement à « Ke•ha•jas ».
    const [title, ...event] = s.title.split(/\s+•\s*|\s*•\s+/);
    const key = filmKey(title);
    let film = films.get(key);
    if (!film) {
      film = {
        key, slug: "", title, director: null, posterUrl: null,
        originalTitle: null, year: null, runtime: null, synopsis: null, genres: [], countries: [], cast: [],
      };
      films.set(key, film);
    }
    film.title = betterTitle(film.title, title);
    film.director ??= s.director ? cleanDirector(s.director) : null;
    // Les images WordPress de Grand Action sont des photos de film, pas des affiches :
    // on leur préfère une vraie affiche fournie par une autre salle.
    if (s.posterUrl && (!film.posterUrl || (isStill(film.posterUrl) && !isStill(s.posterUrl)))) {
      film.posterUrl = s.posterUrl;
    }
    seances.push({
      filmSlug: key, // remplacé par le slug définitif ci-dessous
      cinemaId: s.cinemaId,
      startsAt: s.startsAt,
      version: normalizeVersion(s.version),
      room: s.room,
      bookingUrl: s.bookingUrl,
      notes: normalizeNotes([...event, ...s.notes]),
    });
  }

  // Fiches publiées par les cinémas : on croise toutes celles d'un même film.
  const infos = new Map<string, FilmInfo[]>();
  for (const fi of raw.filmInfos ?? []) {
    const key = filmKey(fi.title.split(/\s+•\s*|\s*•\s+/)[0]);
    infos.set(key, [...(infos.get(key) ?? []), fi.info]);
  }
  for (const f of films.values()) {
    const list = infos.get(f.key);
    if (list) Object.assign(f, mergeInfo(list, f.title));
  }

  // Slugs uniques et lisibles.
  const used = new Set<string>();
  const slugByKey = new Map<string, string>();
  for (const f of films.values()) {
    let slug = slugify(f.title);
    for (let i = 2; used.has(slug); i++) slug = `${slugify(f.title)}-${i}`;
    used.add(slug);
    f.slug = slug;
    slugByKey.set(f.key, slug);
  }
  for (const s of seances) s.filmSlug = slugByKey.get(s.filmSlug)!;
  seances.sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const data: SiteData = {
    generatedAt: raw.generatedAt,
    cinemas: raw.cinemas,
    films: [...films.values()].map(({ key: _key, ...f }) => f),
    seances,
  };
  cache = { mtime, data };
  return data;
}

/** Valeur la plus fréquente (la première rencontrée en cas d'égalité). */
function mode<T>(values: T[]): T | null {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: T | null = null;
  for (const [v, n] of counts) if (best === null || n > counts.get(best)!) best = v;
  return best;
}

function mergeInfo(list: FilmInfo[], title: string): Partial<Film> {
  const present = <T,>(xs: (T | null | undefined)[]) => xs.filter((x): x is T => x != null && x !== "");
  const years = present(list.map((i) => i.year)).filter((y) => y > 1880);
  const longest = <T extends { length: number }>(xs: T[]) => xs.reduce<T | null>((a, b) => (!a || b.length > a.length ? b : a), null);
  const original = present(list.map((i) => i.originalTitle)).find((t) => filmKey(t) !== filmKey(title)) ?? null;
  return {
    originalTitle: original,
    // L'année la plus ancienne : celle de la sortie d'origine plutôt que d'une ressortie.
    year: years.length ? Math.min(...years) : null,
    runtime: mode(present(list.map((i) => i.runtime))),
    genres: longest(list.map((i) => i.genres ?? []).filter((g) => g.length)) ?? [],
    countries: longest(list.map((i) => i.countries ?? []).filter((c) => c.length)) ?? [],
    synopsis: longest(present(list.map((i) => i.synopsis))),
    cast: (longest(list.map((i) => i.cast ?? []).filter((c) => c.length)) ?? []).slice(0, 6),
  };
}

/** « MALRAUX Andre » → « Andre Malraux » ; laisse intacts les noms déjà en casse normale. */
function cleanDirector(name: string): string {
  const m = name.match(/^([A-ZÀ-Ý' -]{2,})\s+(.+)$/);
  if (!m || m[2] === m[2].toUpperCase()) return name;
  const last = m[1].toLowerCase().replace(/(^|[ '-])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase());
  return `${m[2]} ${last}`;
}
