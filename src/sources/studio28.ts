import { USER_AGENT, plainText, type Showtime, type Source } from "../types.js";

/**
 * Studio 28 (WordPress + agenda « Modern Events Calendar »). /tous-les-films/ liste chaque
 * séance comme un lien /films/<slug>/?occurrence=<date>&time=<timestamp unix>, titre dans
 * aria-label. Les fiches films viennent des autres salles lors de la fusion (lib/data.ts).
 */
const BASE = "https://www.cinema-studio28.fr";

function parisTime(unix: number): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  })
    .format(new Date(unix * 1000))
    .replace(" ", "T");
}

export const studio28: Source = {
  kind: "wordpress-mec",
  cinema: {
    id: "studio-28",
    name: "Studio 28",
    arrondissement: "18e",
    address: "10 rue Tholozé",
    website: BASE,
  },
  async fetch() {
    const res = await fetch(`${BASE}/tous-les-films/`, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`Studio 28 → HTTP ${res.status}`);
    const page = await res.text();

    const seen = new Set<string>();
    const out: Showtime[] = [];
    const re = /<a [^>]*aria-label="([^"]+)"[^>]*href="([^"]*\/films\/[^/"]+\/)\?occurrence=\d{4}-\d{2}-\d{2}&amp;time=(\d+)"/g;
    for (const [, label, filmUrl, ts] of page.matchAll(re)) {
      const key = `${filmUrl}|${ts}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        cinemaId: "studio-28",
        title: plainText(label)!,
        startsAt: parisTime(Number(ts)),
        version: null,
        room: null,
        bookingUrl: filmUrl,
        filmUrl,
        posterUrl: null,
        director: null,
        notes: [],
      });
    }
    return out;
  },
};
