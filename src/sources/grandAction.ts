import { USER_AGENT, plainText, toMinutes, type FilmInfo, type Showtime, type Source } from "../types.js";

/**
 * Grand Action (WordPress) : la page /programme/ embarque toute la grille
 * dans `var scheduleData = {...}` ; les titres viennent de l'API WordPress publique.
 */
const BASE = "https://www.legrandaction.com";

interface ShowInfo {
  dim: string;
  room: string;
  lang: string;
  restriction: string;
  showId: string;
  format: string;
}
type MovieSchedule = Record<string, Record<string, Record<string, ShowInfo>>>;

interface WpFilm {
  id: number;
  link: string;
  title: { rendered: string };
  yoast_head_json?: { og_image?: { url: string }[] };
}

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res;
}

const NAMED: Record<string, string> = {
  amp: "&", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘",
  rdquo: "”", ldquo: "“", laquo: "«", raquo: "»", hellip: "…", ndash: "–", mdash: "—",
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => NAMED[name] ?? m);
}

interface MovieLd {
  "@type": string;
  image?: string;
  director?: { name: string } | { name: string }[];
  actor?: { name: string } | { name: string }[];
  duration?: string;
  description?: string;
  genre?: string;
  datePublished?: string | number;
}

const asArray = <T,>(v: T | T[] | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

function movieLd(html: string): MovieLd | null {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1]);
      for (const node of asArray<any>(data["@graph"] ?? data)) {
        if (node?.["@type"] === "Movie") return node as MovieLd;
      }
    } catch {
      // bloc JSON-LD invalide : on passe au suivant
    }
  }
  return null;
}

export const grandAction: Source = {
  kind: "wordpress-schedule",
  cinema: {
    id: "grand-action",
    name: "Grand Action",
    arrondissement: "5e",
    address: "5 rue des Écoles",
    website: BASE,
  },
  async fetch() {
    const page = await (await get(`${BASE}/programme/`)).text();
    const m = page.match(/var\s+scheduleData\s*=\s*(\{.*?\});\s*(?:\n|\/\/)/s);
    if (!m) throw new Error("scheduleData introuvable sur /programme/");
    const movies: Record<string, MovieSchedule[string]> = JSON.parse(m[1]).calendar.movies;

    const ids = Object.keys(movies);
    const films = new Map<string, WpFilm>();
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100).join(",");
      const list: WpFilm[] = await (
        await get(`${BASE}/wp-json/wp/v2/films?include=${chunk}&per_page=100`)
      ).json();
      for (const f of list) films.set(String(f.id), f);
    }

    // Fiche schema.org « Movie » de chaque page film : affiche, réalisateur, durée, synopsis…
    const details = new Map<string, MovieLd>();
    const queue = [...films.entries()];
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
          const [id, f] = next;
          try {
            const ld = movieLd(await (await get(f.link)).text());
            if (ld) details.set(id, ld);
          } catch {
            // Fiche indisponible : on garde les séances sans détails.
          }
        }
      }),
    );

    const out: Showtime[] = [];
    for (const [movieId, days] of Object.entries(movies)) {
      const film = films.get(movieId);
      const ld = details.get(movieId);
      const filmInfo: FilmInfo | undefined = ld && {
        year: ld.datePublished ? Number(String(ld.datePublished).slice(0, 4)) || null : null,
        runtime: toMinutes(ld.duration),
        genres: ld.genre ? [String(ld.genre)] : [],
        synopsis: plainText(ld.description),
        cast: asArray(ld.actor).map((a) => a.name).filter(Boolean),
      };
      const director = asArray(ld?.director).map((d) => d.name).filter(Boolean).join(", ") || null;
      for (const [date, times] of Object.entries(days)) {
        for (const [time, info] of Object.entries(times)) {
          out.push({
            cinemaId: this.cinema.id,
            title: film ? decodeEntities(film.title.rendered) : `Film #${movieId}`,
            startsAt: `${date}T${time}`,
            version: info.lang || null,
            room: info.room ? `Salle ${info.room}` : null,
            bookingUrl: film?.link ?? null,
            filmUrl: film?.link ?? null,
            posterUrl: ld?.image ?? film?.yoast_head_json?.og_image?.[0]?.url ?? null,
            director,
            notes: [info.format, info.restriction].filter(Boolean),
            info: filmInfo,
          });
        }
      }
    }
    return out;
  },
};
