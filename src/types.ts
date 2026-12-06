/** Format commun à toutes les sources. */
export interface Showtime {
  cinemaId: string;
  /** Titre tel que publié par le cinéma. */
  title: string;
  /** Date et heure locales Paris, ISO sans fuseau : "2026-11-25T14:00". */
  startsAt: string;
  /** VO, VF, VOSTF… tel que publié ; null si inconnu. */
  version: string | null;
  room: string | null;
  bookingUrl: string | null;
  filmUrl: string | null;
  posterUrl: string | null;
  director: string | null;
  /** Mention libre : ciné-club, avant-première, 4K… */
  notes: string[];
  /** Fiche du film telle que la publie le cinéma (retirée des séances par run.ts). */
  info?: FilmInfo;
}

/** Informations sur un film, publiées par les cinémas eux-mêmes. Tout est facultatif. */
export interface FilmInfo {
  originalTitle?: string | null;
  year?: number | null;
  /** Durée en minutes. */
  runtime?: number | null;
  genres?: string[];
  countries?: string[];
  synopsis?: string | null;
  cast?: string[];
}

/** Durée ISO 8601 (« PT1H55M »), « 01h55 », « 134 » (minutes) ou secondes → minutes. */
export function toMinutes(v: string | number | null | undefined, unit: "min" | "s" = "min"): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Math.round(unit === "s" ? v / 60 : v) || null;
  const iso = v.match(/^PT(?:(\d+)H)?(?:(\d+)M)?/);
  if (iso && (iso[1] || iso[2])) return Number(iso[1] ?? 0) * 60 + Number(iso[2] ?? 0);
  const hm = v.match(/(\d{1,2})\s*h\s*(\d{1,2})?/i);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2] ?? 0);
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? toMinutes(n, unit) : null;
}

/** Retire balises et espaces superflus d'un texte HTML. */
export function plainText(s: string | null | undefined): string | null {
  if (!s) return null;
  const t = s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#0*39;|&apos;|&rsquo;/g, "’")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
  return t || null;
}

export const splitList = (s: string | null | undefined): string[] =>
  s ? s.split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean) : [];

export interface Cinema {
  id: string;
  name: string;
  arrondissement: string;
  address: string;
  website: string;
}

export interface Source {
  cinema: Cinema;
  /** Identifie la technique de collecte, pour le suivi. */
  kind: string;
  fetch(): Promise<Showtime[]>;
}

export const USER_AGENT =
  "Mozilla/5.0 (compatible; cinemas-paris/0.1; agregateur de programmation)";
