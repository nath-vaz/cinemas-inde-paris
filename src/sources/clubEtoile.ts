import { USER_AGENT, plainText, type Showtime, type Source } from "../types.js";

/**
 * Club de l'Étoile : salle à séances événementielles (ciné-clubs, marathons, opéra).
 * /programmation/ liste chaque séance dans un <article> : affiche, « SAM 28.11 · 15:00 »,
 * titre (h3) et une légende facultative (« Metropolitan Opera », « Gratuit »…).
 */
const BASE = "https://clubdeletoile.fr";

/**
 * « 28.11 » → date complète (l'année n'est pas affichée). La page liste des séances à venir,
 * mais garde parfois quelques jours de séances déjà passées : une date passée depuis moins de
 * 15 jours reste dans l'année courante (run.ts l'écartera), sinon c'est l'année suivante.
 */
function resolveDate(day: number, month: number, now: Date): string {
  const y = now.getUTCFullYear();
  const candidates = [y, y + 1].map((yy) => new Date(Date.UTC(yy, month - 1, day)));
  const cutoff = now.getTime() - 15 * 86_400_000;
  const d = candidates.find((c) => c.getTime() >= cutoff) ?? candidates[1];
  return d.toISOString().slice(0, 10);
}

export const clubEtoile: Source = {
  kind: "club-etoile-html",
  cinema: {
    id: "club-etoile",
    name: "Club de l’Étoile",
    arrondissement: "17e",
    address: "14 rue Troyon",
    website: BASE,
  },
  async fetch() {
    const res = await fetch(`${BASE}/programmation/`, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`Club de l'Étoile → HTTP ${res.status}`);
    const page = await res.text();
    const now = new Date();
    const out: Showtime[] = [];

    for (const art of page.split(/<article class="group">/).slice(1)) {
      const href = art.match(/href="(\/programmation\/[^"]+)"/)?.[1];
      const when = plainText(art.match(/<p class="font-mono[^"]*">([\s\S]*?)<\/p>/)?.[1]);
      const title = plainText(art.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1]);
      const m = when?.match(/(\d{1,2})\.(\d{1,2})\s*·\s*(\d{1,2}):(\d{2})/);
      if (!href || !title || !m) continue;
      const caption = plainText(art.match(/<p class="caption[^"]*">([\s\S]*?)<\/p>/)?.[1]);
      out.push({
        cinemaId: "club-etoile",
        title,
        startsAt: `${resolveDate(Number(m[1]), Number(m[2]), now)}T${m[3].padStart(2, "0")}:${m[4]}`,
        version: null,
        room: null,
        bookingUrl: `${BASE}${href}`,
        filmUrl: `${BASE}${href}`,
        posterUrl: art.match(/<img src="([^"]+)"/)?.[1] ?? null,
        director: null,
        notes: caption ? [caption] : [],
      });
    }
    return out;
  },
};
