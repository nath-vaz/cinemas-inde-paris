import { USER_AGENT, plainText, splitList, toMinutes, type FilmInfo, type Showtime, type Source } from "../types.js";

/**
 * Studio Galande (site Monnaie Services « Erakys »). La page horaires propose une liste de
 * semaines (<option value="2026-11-25">) ; chaque semaine est servie en HTML par
 * /FR/ajax/cine/faisan.horaires.journalier?dprog=<mercredi>. Pour chaque film : une ligne par
 * version, avec 7 cellules (mercredi → mardi) contenant les horaires « 12h30 ».
 */
const BASE = "http://studiogalande.fr";
const WEEKS = 3;

async function get(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.text();
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function parseWeek(html: string, weekStart: string): Showtime[] {
  const out: Showtime[] = [];
  for (const block of html.split(/class="row featurette esp-fiche-horaire/).slice(1)) {
    const title = plainText(block.match(/<h3>([\s\S]*?)<\/h3>/)?.[1]);
    if (!title) continue;
    const filmUrl = block.match(/href="([^"]*\/fiche-film-cinema\/[^"]+)"/)?.[1] ?? null;
    // Image chargée en différé : la vraie affiche est dans data-original (parfois vide).
    const poster = block.match(/class="[^"]*vignette-aff[^"]*"[^>]*data-original="([^"]+)"/)?.[1] ?? null;
    const director = plainText(block.match(/<strong>Réalisation :<\/strong>([^<]*)/)?.[1]);
    const genreDuration = plainText(block.match(/<h3>[\s\S]*?<\/h3>\s*<i>([^<]*)<\/i>/)?.[1]) ?? "";
    const [genre, duration] = genreDuration.split("|").map((x) => x.trim());
    const cast = plainText(block.match(/<strong>Acteurs :<\/strong>([^<]*)/)?.[1])?.replace(/,?\s*\.\.\.$/, "");
    const info: FilmInfo = { genres: splitList(genre), runtime: toMinutes(duration), cast: splitList(cast) };

    // Une ligne par version : libellé dans .b-seance, puis 7 cellules .heure-seance.
    for (const row of block.split(/class="col-12 version-seance"/).slice(1)) {
      const version = plainText(row.match(/class="b-seance">([\s\S]*?)<\/div>/)?.[1])?.replace(/\s+/g, " ").trim() ?? "";
      const cells = row.split(/<div class="col heure-seance\b/).slice(1, 8);
      cells.forEach((cell, i) => {
        for (const m of cell.matchAll(/<a href="([^"]+)"[^>]*>[\s\S]*?(\d{1,2})h(\d{2})/g)) {
          out.push({
            cinemaId: "studio-galande",
            title,
            startsAt: `${addDays(weekStart, i)}T${m[2].padStart(2, "0")}:${m[3]}`,
            version: /VO/i.test(version) ? "VO" : /VF/i.test(version) ? "VF" : null,
            room: null,
            bookingUrl: m[1].replace(/&amp;/g, "&"),
            filmUrl,
            posterUrl: poster && !poster.startsWith("http") ? `${BASE}${poster}` : poster,
            director,
            notes: [],
            info,
          });
        }
      });
    }
  }
  return out;
}

export const studioGalande: Source = {
  kind: "monnaie-services-erakys",
  cinema: {
    id: "studio-galande",
    name: "Studio Galande",
    arrondissement: "5e",
    address: "42 rue Galande",
    website: BASE,
  },
  async fetch() {
    const page = await get(`${BASE}/FR/43/horaires-cinema-studio-galande-beruchetparis.html`);
    const weeks = [...page.matchAll(/<option value="(\d{4}-\d{2}-\d{2})"[^>]*>\s*Semaine/g)].map((m) => m[1]).slice(0, WEEKS);
    if (!weeks.length) throw new Error("Liste des semaines introuvable");
    const out: Showtime[] = [];
    for (const week of weeks) {
      const html = await get(`${BASE}/FR/ajax/cine/faisan.horaires.journalier?idMS=&dprog=${week}`);
      out.push(...parseWeek(html, week));
    }
    return out;
  },
};
