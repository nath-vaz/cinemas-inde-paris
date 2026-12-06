import { USER_AGENT, plainText, splitList, toMinutes, type Cinema, type Showtime, type Source } from "../types.js";

/**
 * Open data du SCARE (« Programmation des cinémas indépendants », plateforme Koumoul).
 * Couverture complète seulement sur les 2-3 prochains jours.
 */
const DATASET =
  "https://koumoul.com/data-fair/api/v1/datasets/lyxgxtgaz5zfv0zu0fa11xq8/lines";

interface Line {
  filmtitle: string;
  filmdirector?: string;
  showstart: string; // "2026-11-22T14:00:00+0100"
  filmversion?: string;
  filmposter?: string;
  showurl?: string;
  evenement?: string;
  filmgenre?: string;
  filmduration?: number; // secondes
  filmstoryline?: string;
  filmcast?: string;
}

const VERSIONS: Record<string, string> = {
  VERSION_ORIGINAL: "VO",
  VERSION_ORIGINAL_LOCAL: "VOSTF",
  VERSION_LOCAL: "VF",
};

function titleCase(s: string): string {
  // Le jeu de données publie les titres en majuscules.
  if (s !== s.toUpperCase()) return s;
  const lower = s.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function scareSource(cinema: Cinema, cinenom: string): Source {
  return {
    kind: "scare-opendata",
    cinema,
    async fetch() {
      const out: Showtime[] = [];
      // Séances passées incluses par le jeu de données : filtrées dans run.ts.
      let url: string | null =
        `${DATASET}?size=500&cinenom_eq=${encodeURIComponent(cinenom)}`;
      while (url) {
        const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
        if (!res.ok) throw new Error(`SCARE → HTTP ${res.status}`);
        const body: { results: Line[]; next?: string } = await res.json();
        for (const l of body.results) {
          out.push({
            cinemaId: cinema.id,
            title: titleCase(l.filmtitle),
            startsAt: l.showstart.slice(0, 16), // déjà en heure de Paris
            version: (l.filmversion && VERSIONS[l.filmversion]) ?? l.filmversion ?? null,
            room: null,
            bookingUrl: l.showurl ?? null,
            filmUrl: null,
            posterUrl: l.filmposter ?? null,
            director: l.filmdirector ?? null,
            notes: l.evenement ? [l.evenement] : [],
            info: {
              runtime: toMinutes(l.filmduration, "s"),
              genres: splitList(l.filmgenre),
              synopsis: plainText(l.filmstoryline),
              cast: splitList(l.filmcast),
            },
          });
        }
        url = body.results.length ? (body.next ?? null) : null;
      }
      return out;
    },
  };
}

export const champo = scareSource(
  {
    id: "champo",
    name: "Le Champo",
    arrondissement: "5e",
    address: "51 rue des Écoles",
    website: "https://www.cinema-lechampo.com",
  },
  "Le Champo",
);
