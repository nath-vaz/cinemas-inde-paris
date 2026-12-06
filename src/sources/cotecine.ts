import { USER_AGENT, plainText, splitList, toMinutes, type Cinema, type FilmInfo, type Showtime, type Source } from "../types.js";

/**
 * Sites de cinéma « Cotecine » (Balzac, Entrepôt…). La page /horaires/ liste chaque film
 * (bloc .hr_film : titre, affiche, durée, réalisateur, casting, genre) suivi de ses séances.
 * Chaque lien de réservation encode l'horaire exact : /reserver/F<film>/D<timestamp unix>/<VERSION>/…
 * Pages servies en Latin-1.
 */

/** Timestamp unix → "2026-11-25T11:10" à l'heure de Paris. */
function parisTime(unix: number): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  })
    .format(new Date(unix * 1000))
    .replace(" ", "T");
}

const strip = (s: string | undefined) => (s ? plainText(s) : null);

/**
 * Code de version dans l'URL de réservation. « VOST » et « VF » sont sans ambiguïté ;
 * un « VO » simple dépend du cinéma (voir `plainVo`) :
 *  - Entrepôt : films français dans leur langue (Le Noël d'Ernest et Célestine) → VF ;
 *  - Jeu de Paume : films étrangers sous-titrés (Chungking Express) → VO.
 */
const VERSIONS: Record<string, string> = { VOST: "VO", VOSTF: "VO", VF: "VF", VFST: "VF" };

/** Étiquettes Cotecine utiles au spectateur. */
const TAGS: Record<string, string> = { AVP: "Avant-première", JEUNESPUBLIC: "Jeune public", CINECLUB: "Ciné-club", DEBAT: "Débat", RENCONTRE: "Rencontre" };

/** « En avant-première Jean Cocteau » → titre « Jean Cocteau » + mention « Avant-première ». */
function splitPrefix(title: string): { title: string; note: string | null } {
  const m = title.match(/^(en avant[- ]premi[eè]re|avant[- ]premi[eè]re|ciné[- ]club|séance spéciale)\s*:?\s+(.+)$/i);
  if (!m) return { title, note: null };
  const note = /avant/i.test(m[1]) ? "Avant-première" : m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
  return { title: m[2], note };
}

export function cotecineSource(cinema: Cinema, plainVo: "VO" | "VF"): Source {
  return {
    kind: "cotecine-html",
    cinema,
    async fetch() {
      const res = await fetch(`${cinema.website}/horaires/`, { headers: { "User-Agent": USER_AGENT } });
      if (!res.ok) throw new Error(`${cinema.website}/horaires/ → HTTP ${res.status}`);
      const charset = /charset=([\w-]+)/i.exec(res.headers.get("content-type") ?? "")?.[1] ?? "windows-1252";
      const page = new TextDecoder(charset).decode(await res.arrayBuffer());

      const out: Showtime[] = [];
      for (const block of page.split(/<div class="hr_film\b/).slice(1)) {
        const head = block.match(/<h2>\s*<a href="([^"]*\/film\/\d+\/)"[^>]*>([\s\S]*?)<\/a>/);
        if (!head) continue;
        const [, filmUrl, rawTitle] = head;
        const { title, note } = splitPrefix(strip(rawTitle)!);
        const poster = block.match(/<img src="([^"]+)"[^>]*class="hr_aff"/)?.[1] ?? null;
        const director = strip(block.match(/class="hr_p hr_real">[^<]*<strong>([\s\S]*?)<\/strong>/)?.[1]);
        const info: FilmInfo = {
          runtime: toMinutes(strip(block.match(/class="hr_p hr_dur">[^<]*<strong>([^<]+)<\/strong>/)?.[1])),
          cast: splitList(strip(block.match(/class="hr_p hr_cast">\s*Avec\s*([\s\S]*?)<\/p>/)?.[1])),
          genres: splitList(strip(block.match(/class="hr_p genre">[^<]*<strong>([\s\S]*?)<\/strong>/)?.[1])),
        };

        // Une ligne (.frow) par version / type de séance : étiquettes, puis liens horaires.
        for (const row of block.split(/class="frow\b/).slice(1)) {
          const tags = [...new Set([...row.matchAll(/class="tag tag-([A-Z-]+)"/g)].map((t) => TAGS[t[1]]).filter(Boolean))];
          for (const m of row.matchAll(/<a href="([^"]*\/reserver\/F\d+\/D(\d+)\/([A-Z0-9-]+)\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
            const [, bookingUrl, ts, version, inner] = m;
            const extra = strip(inner.match(/class="infos_seance">([\s\S]*?)<\/span>/)?.[1]);
            out.push({
              cinemaId: cinema.id,
              title,
              startsAt: parisTime(Number(ts)),
              version: version === "VO" ? plainVo : (VERSIONS[version] ?? version),
              room: null,
              bookingUrl,
              filmUrl,
              posterUrl: poster?.replace(/\/c_\d+_\d+_\d+_\d+\//, "/c_310_420/") ?? null,
              director,
              notes: [...new Set([note, ...tags, extra].filter((n): n is string => !!n))],
              info,
            });
          }
        }
      }
      return out;
    },
  };
}

export const cotecineSources: Source[] = [
  cotecineSource({ id: "balzac", name: "Le Balzac", arrondissement: "8e", address: "1 rue Balzac", website: "https://www.cinemabalzac.com" }, "VF"),
  cotecineSource({ id: "entrepot", name: "L’Entrepôt", arrondissement: "14e", address: "7-9 rue Francis-de-Pressensé", website: "https://www.cinemalentrepot.fr" }, "VF"),
  cotecineSource({ id: "jeu-de-paume", name: "Jeu de Paume", arrondissement: "1er", address: "1 place de la Concorde", website: "https://www.cinema.jeudepaume.org" }, "VO"),
  // « VO » = films étrangers sous-titrés (Ohong Village, Blonde Vénus).
  cotecineSource({ id: "archipel", name: "L’Archipel", arrondissement: "10e", address: "17 boulevard de Strasbourg", website: "https://www.larchipelcinema.com" }, "VO"),
];
