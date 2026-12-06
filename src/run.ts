import { mkdirSync, writeFileSync } from "node:fs";
import { sources } from "./sources/index.js";
import type { FilmInfo, Showtime } from "./types.js";

/** Heure courante à Paris, au format "2026-11-25T14:00". */
function nowParis(): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(new Date());
  return parts.replace(" ", "T");
}

const only = process.argv.slice(2);
const selected = only.length ? sources.filter((s) => only.includes(s.cinema.id)) : sources;

const now = nowParis();
const all: Showtime[] = [];
const report: { cinema: string; kind: string; ok: boolean; showtimes: number; films: number; lastDay: string | null; error?: string }[] = [];

/**
 * Les salles sont indépendantes : on en collecte plusieurs à la fois (chaque source garde
 * son propre rythme de requêtes). La durée totale ≈ celle de la salle la plus lente.
 */
const PARALLEL_SOURCES = 8;
const t0All = Date.now();

async function collect(source: (typeof selected)[number]) {
  const t0 = Date.now();
  try {
    const raw = await source.fetch();
    // Dédoublonnage (même salle, même heure, même titre) et séances passées retirées.
    const seen = new Set<string>();
    const list = raw
      .filter((s) => s.startsAt >= now)
      .filter((s) => {
        const key = `${s.title}|${s.startsAt}|${s.room ?? ""}`;
        return seen.has(key) ? false : (seen.add(key), true);
      })
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    console.log(`✓ ${source.cinema.name.padEnd(18)} ${String(list.length).padStart(4)} séances  (${source.kind}, ${Date.now() - t0} ms)`);
    return { list, entry: { cinema: source.cinema.name, kind: source.kind, ok: true, showtimes: list.length, films: new Set(list.map((s) => s.title)).size, lastDay: list.at(-1)?.startsAt.slice(0, 10) ?? null } };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`✗ ${source.cinema.name.padEnd(18)} ÉCHEC : ${message}`);
    return { list: [] as Showtime[], entry: { cinema: source.cinema.name, kind: source.kind, ok: false, showtimes: 0, films: 0, lastDay: null, error: message } };
  }
}

// File d'attente simple, résultats rangés dans l'ordre des sources.
const results: Awaited<ReturnType<typeof collect>>[] = new Array(selected.length);
let next = 0;
await Promise.all(
  Array.from({ length: Math.min(PARALLEL_SOURCES, selected.length) }, async () => {
    while (next < selected.length) {
      const i = next++;
      results[i] = await collect(selected[i]);
    }
  }),
);
for (const r of results) {
  all.push(...r.list);
  report.push(r.entry);
}
console.log(`\nCollecte terminée en ${Math.round((Date.now() - t0All) / 1000)} s`);

// Fiches films : une par cinéma et par titre, retirées des séances pour alléger le fichier.
const filmInfos: { cinemaId: string; title: string; posterUrl: string | null; director: string | null; info: FilmInfo }[] = [];
const seenInfo = new Set<string>();
for (const s of all) {
  const key = `${s.cinemaId}|${s.title}`;
  if (s.info && !seenInfo.has(key)) {
    seenInfo.add(key);
    filmInfos.push({ cinemaId: s.cinemaId, title: s.title, posterUrl: s.posterUrl, director: s.director, info: s.info });
  }
  delete s.info;
}

mkdirSync("data", { recursive: true });
writeFileSync(
  "data/showtimes.json",
  JSON.stringify({ generatedAt: new Date().toISOString(), cinemas: selected.map((s) => s.cinema), report, filmInfos, showtimes: all }, null, 2),
);
console.log(`\n${all.length} séances écrites dans data/showtimes.json`);
if (report.some((r) => !r.ok)) process.exitCode = 1;
