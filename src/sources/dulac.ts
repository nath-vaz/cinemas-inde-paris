import { USER_AGENT, plainText, splitList, toMinutes, type Cinema, type FilmInfo, type Showtime, type Source } from "../types.js";

function filmInfo(f: Record<string, any> | undefined): FilmInfo | undefined {
  if (!f) return undefined;
  const year = f.field_film_year ?? f.field_film_release_date?.slice(0, 4);
  return {
    originalTitle: f.field_film_original_title || null,
    year: year ? Number(year) : null,
    runtime: toMinutes(f.field_film_duration),
    genres: splitList(f.field_film_genres_text),
    synopsis: plainText(f.field_film_synopsis?.value),
    cast: splitList(plainText(f.field_film_casting?.value)),
  };
}

/**
 * Réseau Dulac Cinémas (Reflet Médicis, Arlequin, Escurial, Majestic Bastille,
 * Majestic Passy). Le site public dulaccinemas.com lit une API JSON:API Drupal
 * ouverte (/api/drupal/node/seance), filtrable par cinéma et par date.
 */
const API = "https://www.dulaccinemas.com/api/drupal/node/seance";
const WEEKS_AHEAD = 4;

interface Resource {
  type: string;
  id: string;
  attributes: Record<string, any>;
  relationships?: Record<string, { data: { type: string; id: string } | null }>;
}
interface Page {
  data: Resource[];
  included?: Resource[];
  links?: { next?: { href: string } };
}

const TYPES: Record<string, string> = {
  "avant-premiere": "Avant-première",
  "cine-club": "Ciné-club",
  rencontre: "Rencontre",
};

export function dulacSource(cinema: Cinema, dulacCinemaId: string): Source {
  return {
    kind: "dulac-drupal",
    cinema,
    async fetch() {
      const from = new Date();
      const to = new Date(from.getTime() + WEEKS_AHEAD * 7 * 86_400_000);
      const params = new URLSearchParams({
        include: "field_seance_film,field_seance_salle",
        sort: "field_seance_date",
        "page[limit]": "50",
        "filter[cinema][condition][path]": "field_seance_salle.field_salle_cinema.id",
        "filter[cinema][condition][value]": dulacCinemaId,
        "filter[from][condition][path]": "field_seance_date",
        "filter[from][condition][operator]": ">=",
        "filter[from][condition][value]": from.toISOString(),
        "filter[to][condition][path]": "field_seance_date",
        "filter[to][condition][operator]": "<=",
        "filter[to][condition][value]": to.toISOString(),
      });

      const out: Showtime[] = [];
      let url: string | null = `${API}?${params}`;
      for (let guard = 0; url && guard < 40; guard++) {
        const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
        if (!res.ok) throw new Error(`Dulac → HTTP ${res.status}`);
        const page = (await res.json()) as Page;
        const included = new Map((page.included ?? []).map((r) => [`${r.type}:${r.id}`, r]));
        const rel = (r: Resource, key: string) => {
          const d = r.relationships?.[key]?.data;
          return d ? included.get(`${d.type}:${d.id}`) : undefined;
        };

        for (const s of page.data) {
          const a = s.attributes;
          if (a.field_seance_is_cancelled) continue;
          const film = rel(s, "field_seance_film")?.attributes;
          const salle = rel(s, "field_seance_salle")?.attributes.title as string | undefined;
          const date: string = Array.isArray(a.field_seance_date) ? a.field_seance_date[0] : a.field_seance_date;
          const notes = [TYPES[a.field_seance_type] ?? (a.field_seance_type !== "standard" ? a.field_seance_type : null), a.field_seance_event_label]
            .filter(Boolean) as string[];
          out.push({
            cinemaId: cinema.id,
            title: film?.title ?? a.title,
            startsAt: date.slice(0, 16), // "+01:00" : déjà l'heure de Paris
            version: a.field_seance_version ?? null,
            room: salle ? salle.replace(/\s*\(.*\)$/, "") : null,
            bookingUrl: a.field_seance_booking_url?.uri ?? null,
            filmUrl: film?.field_film_slug ? `https://www.dulaccinemas.com/film/${film.field_film_slug}` : null,
            posterUrl: film?.field_film_poster_url?.uri ?? null,
            director: film?.field_film_director ?? null,
            notes,
            info: filmInfo(film),
          });
        }
        url = page.links?.next?.href ?? null;
      }
      return out;
    },
  };
}

/** Identifiants Drupal lus sur /api/drupal/node/cinema. */
const SALLES: [id: string, name: string, arrondissement: string, address: string, slug: string, dulacId: string][] = [
  ["reflet-medicis", "Reflet Médicis", "5e", "3 rue Champollion", "reflet-medicis", "be27e54c-d232-4e38-a5ce-3a21fbeac9c1"],
  ["arlequin", "L’Arlequin", "6e", "76 rue de Rennes", "larlequin", "5641f6ff-2022-42d6-9355-1903dce68087"],
  ["escurial", "Escurial", "13e", "11 boulevard de Port-Royal", "escurial", "f4ffdc9f-61f4-49de-b6b5-1df48d9ea2f9"],
  ["majestic-bastille", "Majestic Bastille", "11e", "4 boulevard Richard-Lenoir", "majestic-bastille", "ff6e2d00-0851-4062-b328-4cbdb93a68ce"],
  ["majestic-passy", "Majestic Passy", "16e", "18-20 rue de Passy", "majestic-passy", "db065d9f-67ad-4cc9-8ddf-5f30aed33236"],
];

export const dulacSources: Source[] = SALLES.map(([id, name, arrondissement, address, slug, dulacId]) =>
  dulacSource({ id, name, arrondissement, address, website: `https://www.dulaccinemas.com/cinema/${slug}` }, dulacId),
);
