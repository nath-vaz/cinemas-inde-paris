import { USER_AGENT, plainText, type Cinema, type Showtime, type Source } from "../types.js";

/**
 * Module de réservation Cotecine (<salle>.cotecine.fr/reserver/), pour les salles dont le site
 * n'affiche pas d'horaires lisibles (Christine, Écoles, Filmothèque, Lucernaire).
 *
 * On ne lit que les listes déroulantes publiques du formulaire, comme un visiteur :
 *  - /reserver/                                   → <select name="modresa_film"> (films)
 *  - /reserver/ajax/?modresa_film=ID              → {"2026-11-29": "dimanche 29 novembre"}
 *  - /reserver/ajax/?modresa_film=ID&modresa_jour → {"1795969800/VO/219854": "17h30 - VO"}
 * Rien n'est réservé : le choix des places et le paiement viennent après, et ne sont jamais appelés.
 */
const CONCURRENCY = 3;

function parisTime(unix: number): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  })
    .format(new Date(unix * 1000))
    .replace(" ", "T");
}

async function pool<T>(items: T[], worker: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await worker(item);
    }),
  );
}

export function cotecineVadSource(cinema: Cinema, vadBase: string): Source {
  const get = async (url: string): Promise<string> => {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
    // Pages en Latin-1, réponses AJAX en JSON (ASCII échappé).
    return new TextDecoder("windows-1252").decode(await res.arrayBuffer());
  };
  const json = async (url: string): Promise<Record<string, string>> => {
    const text = await get(url);
    try {
      const data = JSON.parse(text);
      return data && typeof data === "object" && !Array.isArray(data) ? data : {};
    } catch {
      return {}; // ex. « oups » quand la combinaison n'existe plus
    }
  };

  return {
    kind: "cotecine-vad",
    cinema,
    async fetch() {
      const page = await get(`${vadBase}/reserver/`);
      const select = page.match(/<select name="modresa_film">([\s\S]*?)<\/select>/)?.[1];
      if (!select) throw new Error("Liste des films introuvable sur /reserver/");
      const films = [...select.matchAll(/<option value="(\d+)"[^>]*>([^<]+)/g)].map((m) => ({ id: m[1], title: plainText(m[2])! }));

      const out: Showtime[] = [];
      await pool(films, async (film) => {
        const days = Object.keys(await json(`${vadBase}/reserver/ajax/?modresa_film=${film.id}`));
        for (const day of days) {
          const sessions = await json(`${vadBase}/reserver/ajax/?modresa_film=${film.id}&modresa_jour=${day}`);
          for (const [key, label] of Object.entries(sessions)) {
            const [ts, version] = key.split("/");
            if (!/^\d{9,}$/.test(ts)) continue;
            const note = plainText(label.split(" - ").slice(2).join(" - "));
            out.push({
              cinemaId: cinema.id,
              title: film.title,
              startsAt: parisTime(Number(ts)),
              version: /^VO/i.test(version) ? "VO" : /^VF/i.test(version) ? "VF" : version || null,
              room: null,
              bookingUrl: `${vadBase}/reserver/F${film.id}/`,
              filmUrl: null,
              posterUrl: null,
              director: null,
              notes: note ? [note] : [],
            });
          }
        }
      });
      return out;
    },
  };
}

export const cotecineVadSources: Source[] = [
  cotecineVadSource(
    { id: "christine", name: "Christine Cinéma Club", arrondissement: "6e", address: "4 rue Christine", website: "https://pariscinemaclub.com/christine-cinema-club/" },
    "https://christinecinemaclub.cotecine.fr",
  ),
  cotecineVadSource(
    { id: "ecoles", name: "Écoles Cinéma Club", arrondissement: "5e", address: "23 rue des Écoles", website: "https://pariscinemaclub.com/ecoles-cinema-club/" },
    "https://ecolescinemaclub.cotecine.fr",
  ),
  cotecineVadSource(
    { id: "filmotheque", name: "La Filmothèque du Quartier Latin", arrondissement: "5e", address: "9 rue Champollion", website: "https://lafilmotheque.fr" },
    "https://lafilmotheque-vad.cotecine.fr",
  ),
  cotecineVadSource(
    { id: "lucernaire", name: "Lucernaire", arrondissement: "6e", address: "53 rue Notre-Dame-des-Champs", website: "https://www.lucernaire.fr/cinema/" },
    "https://lucernaire-vad.cotecine.fr",
  ),
];
