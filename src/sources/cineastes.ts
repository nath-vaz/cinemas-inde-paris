import { USER_AGENT, plainText, splitList, toMinutes, type FilmInfo, type Showtime, type Source } from "../types.js";

/**
 * Cinéma des Cinéastes (site maison, rendu serveur). /movies/index liste chaque film
 * dans un <article> : onglets de jours (« mardi 24 nove. », id-day=N), puis une liste
 * d'horaires par jour (« 14:00 (VF) » + lien de réservation).
 */
const BASE = "https://cinema-des-cineastes.fr";

const MONTHS: Record<string, number> = {
  janv: 1, janvi: 1, "févr": 2, fevr: 2, "févri": 2, mars: 3, avri: 4, avr: 4, mai: 5, juin: 6,
  juil: 7, juill: 7, "août": 8, aout: 8, sept: 9, septe: 9, octo: 10, oct: 10, nove: 11, nov: 11,
  "déce": 12, dece: 12, "déc": 12,
};

function decode(s: string): string {
  return s
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** « mardi 24 nove. » → "2026-11-24", en prenant l'année qui rend la date la plus proche d'aujourd'hui. */
function parseDay(label: string, today: Date): string | null {
  const m = label.toLowerCase().match(/(\d{1,2})\s+([a-zéû]+)/);
  if (!m) return null;
  const month = MONTHS[m[2]] ?? MONTHS[m[2].slice(0, 4)];
  if (!month) return null;
  const day = Number(m[1]);
  let best: Date | null = null;
  for (const y of [today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1]) {
    const d = new Date(Date.UTC(y, month - 1, day));
    if (!best || Math.abs(d.getTime() - today.getTime()) < Math.abs(best.getTime() - today.getTime())) best = d;
  }
  return best!.toISOString().slice(0, 10);
}

export const cineastes: Source = {
  kind: "cineastes-html",
  cinema: {
    id: "cineastes",
    name: "Cinéma des Cinéastes",
    arrondissement: "17e",
    address: "7 avenue de Clichy",
    website: BASE,
  },
  async fetch() {
    const res = await fetch(`${BASE}/movies/index`, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`Cinéastes → HTTP ${res.status}`);
    const page = await res.text();
    const today = new Date();
    const out: Showtime[] = [];

    for (const block of page.split(/<article class="article-large film"/).slice(1)) {
      const film = block.match(/<h1><a href="([^"]*\/movies\/show\/(\d+))">([\s\S]*?)<\/a>/);
      if (!film) continue;
      const [, filmUrl, filmId, rawTitle] = film;
      const director = block.match(/<b>De : <\/b>([^<]+)/)?.[1];
      const field = (label: string) => block.match(new RegExp(`<b>${label} : </b>([\\s\\S]*?)</li>`))?.[1];
      // Genre : premier <b> sans « : » dans la liste des caractéristiques.
      const genre = block.match(/<li>\s*<b>([^<:]+)<\/b>/)?.[1];
      const filmInfo: FilmInfo = {
        runtime: toMinutes(field("Durée") && decode(field("Durée")!)),
        countries: splitList(field("Nationalité") && decode(field("Nationalité")!)),
        genres: splitList(genre && decode(genre)),
        cast: splitList(field("Avec") && decode(field("Avec")!)),
        synopsis: plainText(block.match(/<div class="article-data[\s\S]*?<\/ul>\s*<p>([\s\S]*?)<\/p>/)?.[1]),
      };

      // Onglets : id-day → date.
      const days = new Map<string, string>();
      for (const m of block.matchAll(/class="day-trigger" id-day="(\d+)">([\s\S]*?)<\/button>/g)) {
        const date = parseDay(decode(m[2]), today);
        if (date) days.set(m[1], date);
      }

      for (const list of block.matchAll(/<ul class="film-tickets-hours" id-day="(\d+)">([\s\S]*?)<\/ul>/g)) {
        const date = days.get(list[1]);
        if (!date) continue;
        for (const li of list[2].matchAll(/<li>([\s\S]*?)<\/li>/g)) {
          const time = li[1].match(/(\d{1,2}):(\d{2})\s*(?:\(([^)]+)\))?/);
          if (!time) continue;
          const booking = li[1].match(/<a href="([^"]+)"/)?.[1] ?? null;
          out.push({
            cinemaId: "cineastes",
            title: decode(rawTitle),
            startsAt: `${date}T${time[1].padStart(2, "0")}:${time[2]}`,
            version: time[3]?.trim() ?? null,
            room: null,
            bookingUrl: booking,
            filmUrl,
            posterUrl: `${BASE}/storage/movies/${filmId}/cover.jpg`,
            director: director ? decode(director) : null,
            notes: [],
            info: filmInfo,
          });
        }
      }
    }
    return out;
  },
};
