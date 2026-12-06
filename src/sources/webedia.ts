import { USER_AGENT, plainText, splitList, toMinutes, type Cinema, type FilmInfo, type Showtime, type Source } from "../types.js";

/**
 * Sites de cinéma « Webedia Movies Pro » (Gatsby). Chaque site sert sur son propre
 * domaine un relais public vers l'API Boxoffice : /api/gatsby-source-boxofficeapi/.
 * C'est l'appel que fait la page /films/ elle-même, sans authentification.
 */
interface WebediaShowtime {
  startsAt: string; // "2026-11-29T10:30:00", heure locale
  tags: string[];
  isExpired: boolean;
  screen?: { name?: string };
  data?: { ticketing?: { urls: string[]; provider: string }[] };
}
type Schedule = Record<string, { schedule: Record<string, Record<string, WebediaShowtime[]>> }>;

interface WebediaMovie {
  id: string;
  title: string;
  poster?: string;
  directors?: { nodes: { person: { firstName?: string; lastName?: string } }[] };
  originalTitle?: string | null;
  runtime?: number | null; // secondes
  genres?: string | null;
  synopsis?: string | null;
  casting?: string[];
  release?: string | null; // première sortie, ex. "1956-02-29T00:00:00.000Z"
}

function info(m: WebediaMovie | undefined): FilmInfo | undefined {
  if (!m) return undefined;
  return {
    originalTitle: m.originalTitle || null,
    year: m.release ? Number(m.release.slice(0, 4)) : null,
    runtime: toMinutes(m.runtime, "s"),
    genres: splitList(m.genres),
    synopsis: plainText(m.synopsis),
    cast: m.casting ?? [],
  };
}

const WEEKS_AHEAD = 4;

function version(tags: string[]): string | null {
  if (tags.includes("Localization.Version.Original")) return "VO";
  if (tags.includes("Localization.Language.French")) return "VF";
  return null;
}

/** Les étiquettes Boxoffice perdent accents et apostrophes : on rétablit les plus courantes. */
const LABELS: Record<string, string> = {
  cineclub: "Ciné-club",
  avantpremiere: "Avant-première",
  debatsrencontres: "Débat",
  rencontre: "Rencontre",
  jeunepublic: "Jeune public",
  lenfancedelart: "L’enfance de l’art",
};

/** Labels éditoriaux (« CineClub », « AvantPremiere »…), sauf ceux qui nomment une salle. */
function labels(tags: string[]): string[] {
  return tags
    .filter((t) => t.startsWith("BoostPos.XpEtLabels.") && !/\.(Salle|Diffusion)/i.test(t))
    .map((t) => {
      const raw = t.replace("BoostPos.XpEtLabels.", "");
      return LABELS[raw.toLowerCase()] ?? raw.replace(/([a-z])([A-Z])/g, "$1 $2");
    });
}

function isoLocal(d: Date): string {
  return d.toISOString().slice(0, 10) + "T03:00:00";
}

export function webediaSource(cinema: Cinema, theaterId: string): Source {
  const api = `${cinema.website}/api/gatsby-source-boxofficeapi`;
  const get = async <T>(url: string): Promise<T> => {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
    return res.json() as Promise<T>;
  };

  return {
    kind: "webedia-boxoffice",
    cinema,
    async fetch() {
      const from = new Date();
      const to = new Date(from.getTime() + WEEKS_AHEAD * 7 * 86_400_000);
      const params = new URLSearchParams({
        from: isoLocal(from),
        to: isoLocal(to),
        theaters: JSON.stringify({ id: theaterId, timeZone: "Europe/Paris" }),
      });
      const schedule = await get<Schedule>(`${api}/schedule?${params}`);
      const byMovie = schedule[theaterId]?.schedule ?? {};

      const ids = Object.keys(byMovie);
      const movies = new Map<string, WebediaMovie>();
      for (let i = 0; i < ids.length; i += 40) {
        const q = ids.slice(i, i + 40).map((id) => `ids=${encodeURIComponent(id)}`).join("&");
        const list = await get<WebediaMovie[]>(`${api}/movies?basic=false&castingLimit=3&${q}`);
        for (const m of list) movies.set(m.id, m);
      }

      const out: Showtime[] = [];
      for (const [movieId, days] of Object.entries(byMovie)) {
        const movie = movies.get(movieId);
        const director = movie?.directors?.nodes
          .map((n) => [n.person.firstName, n.person.lastName].filter(Boolean).join(" "))
          .join(", ");
        const filmInfo = info(movie);
        for (const shows of Object.values(days)) {
          for (const s of shows) {
            if (s.isExpired) continue;
            const ticketing = s.data?.ticketing ?? [];
            out.push({
              cinemaId: cinema.id,
              title: movie?.title ?? `Film #${movieId}`,
              startsAt: s.startsAt.slice(0, 16),
              version: version(s.tags),
              room: s.screen?.name ?? null,
              bookingUrl: (ticketing.find((t) => t.provider === "default") ?? ticketing[0])?.urls[0] ?? null,
              filmUrl: null,
              posterUrl: movie?.poster ?? null,
              director: director || null,
              notes: labels(s.tags),
              info: filmInfo,
            });
          }
        }
      }
      return out;
    },
  };
}

/** Identifiants trouvés dans le sitemap de chaque site (/theaters/<id>-<nom>/). */
const SALLES: [id: string, name: string, arrondissement: string, address: string, website: string, theaterId: string][] = [
  ["louxor", "Le Louxor", "10e", "170 boulevard de Magenta", "https://www.cinemalouxor.fr", "W7510"],
  ["3-luxembourg", "Les 3 Luxembourg", "6e", "67 rue Monsieur-le-Prince", "https://www.lestroisluxembourg.com", "C0095"],
  ["brady", "Le Brady", "10e", "39 boulevard de Strasbourg", "https://www.lebrady.fr", "C0023"],
  ["epee-de-bois", "Épée de Bois", "5e", "100 rue Mouffetard", "https://www.cine-epeedebois.fr", "W7504"],
  ["luminor", "Luminor Hôtel de Ville", "4e", "20 rue du Temple", "https://www.luminor-hoteldeville.com", "C0013"],
  ["max-linder", "Max Linder Panorama", "9e", "24 boulevard Poissonnière", "https://www.maxlinder.com", "C0089"],
  ["nouvel-odeon", "Nouvel Odéon", "6e", "6 rue de l’École-de-Médecine", "https://www.nouvelodeon.com", "C0041"],
  ["pantheon", "Cinéma du Panthéon", "5e", "13 rue Victor-Cousin", "https://www.cinemadupantheon.fr", "C0076"],
  ["saint-germain", "Le Saint-Germain-des-Prés", "6e", "22 rue Guillaume-Apollinaire", "https://www.lesaintgermaindespres.com", "C0096"],
  ["5-caumartin", "Les 5 Caumartin", "9e", "101 rue Saint-Lazare", "https://www.multicine.fr", "C0012"],
  ["7-parnassiens", "Les 7 Parnassiens", "14e", "98 boulevard du Montparnasse", "https://www.multicine.fr", "C0025"],
  ["elysees-lincoln", "Élysées Lincoln", "8e", "14 rue Lincoln", "https://www.multicine.fr", "C0108"],
];

export const webediaSources: Source[] = SALLES.map(([id, name, arrondissement, address, website, theaterId]) =>
  webediaSource({ id, name, arrondissement, address, website }, theaterId),
);
