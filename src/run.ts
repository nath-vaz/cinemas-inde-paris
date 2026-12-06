/**
 * Collecte des programmes → data/showtimes.json.
 *
 *   npm run scrape                 toutes les salles
 *   npm run scrape -- louxor balzac   seulement certaines (les autres gardent leurs données)
 *
 * Le fichier n'est jamais appauvri par accident :
 *  - une salle non demandée garde ses séances à venir de la collecte précédente ;
 *  - une salle en échec (site en panne ou modifié) aussi, et le script se termine en erreur ;
 *  - une salle qui passe soudain de beaucoup de séances à zéro est traitée comme un échec.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { sources } from "./sources/index.js";
import type { Cinema, FilmInfo, Showtime, Source } from "./types.js";

const FILE = "data/showtimes.json";
/** Au-dessus de ce nombre de séances connues, « 0 séance » est jugé suspect. */
const MIN_KNOWN_FOR_EMPTY = 5;
/** Salles collectées en même temps (chaque source garde son propre rythme de requêtes). */
const PARALLEL_SOURCES = 8;

interface ReportEntry {
  cinemaId: string;
  cinema: string;
  kind: string;
  ok: boolean;
  showtimes: number;
  films: number;
  lastDay: string | null;
  error?: string;
  /** Séances de la collecte précédente conservées parce que celle-ci a échoué. */
  keptPrevious?: number;
}
interface FilmInfoEntry {
  cinemaId: string;
  title: string;
  posterUrl: string | null;
  director: string | null;
  info: FilmInfo;
}
interface Saved {
  generatedAt: string;
  cinemas: Cinema[];
  report: ReportEntry[];
  filmInfos?: FilmInfoEntry[];
  showtimes: Showtime[];
}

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
const unknown = only.filter((id) => !sources.some((s) => s.cinema.id === id));
if (unknown.length) {
  console.error(`Salle(s) inconnue(s) : ${unknown.join(", ")}\nIdentifiants valides : ${sources.map((s) => s.cinema.id).join(", ")}`);
  process.exit(2);
}
const selected = only.length ? sources.filter((s) => only.includes(s.cinema.id)) : sources;

const now = nowParis();
const previous: Saved | null = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, "utf8")) as Saved) : null;
const previousShows = (cinemaId: string) => (previous?.showtimes ?? []).filter((s) => s.cinemaId === cinemaId && s.startsAt >= now);

async function collect(source: Source) {
  const t0 = Date.now();
  const base = { cinemaId: source.cinema.id, cinema: source.cinema.name, kind: source.kind };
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
    const known = previousShows(source.cinema.id).length;
    if (list.length === 0 && known >= MIN_KNOWN_FOR_EMPTY) {
      throw new Error(`0 séance trouvée alors que ${known} étaient connues : site modifié, ou cinéma fermé ?`);
    }
    console.log(`✓ ${source.cinema.name.padEnd(28)} ${String(list.length).padStart(4)} séances  (${source.kind}, ${Date.now() - t0} ms)`);
    const entry: ReportEntry = { ...base, ok: true, showtimes: list.length, films: new Set(list.map((s) => s.title)).size, lastDay: list.at(-1)?.startsAt.slice(0, 10) ?? null };
    return { source, list, entry };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`✗ ${source.cinema.name.padEnd(28)} ÉCHEC : ${message}`);
    const entry: ReportEntry = { ...base, ok: false, showtimes: 0, films: 0, lastDay: null, error: message };
    return { source, list: [] as Showtime[], entry };
  }
}

// File d'attente simple : la durée totale ≈ celle de la salle la plus lente.
const t0All = Date.now();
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
console.log(`\nCollecte terminée en ${Math.round((Date.now() - t0All) / 1000)} s`);

// Fusion, dans l'ordre des sources : données fraîches, sinon collecte précédente.
const byId = new Map(results.map((r) => [r.source.cinema.id, r]));
const all: Showtime[] = [];
const filmInfos: FilmInfoEntry[] = [];
const report: ReportEntry[] = [];
const seenInfo = new Set<string>();
let kept = 0;

for (const source of sources) {
  const id = source.cinema.id;
  const r = byId.get(id);

  if (r?.entry.ok) {
    all.push(...r.list);
    // Fiche film : une par cinéma et par titre, retirée des séances pour alléger le fichier.
    for (const s of r.list) {
      const key = `${id}|${s.title}`;
      if (s.info && !seenInfo.has(key)) {
        seenInfo.add(key);
        filmInfos.push({ cinemaId: id, title: s.title, posterUrl: s.posterUrl, director: s.director, info: s.info });
      }
    }
    report.push(r.entry);
    continue;
  }

  // Non demandée, ou en échec : on garde la collecte précédente de cette salle.
  const old = previousShows(id);
  if (old.length) {
    all.push(...old);
    const titles = new Set(old.map((s) => s.title));
    filmInfos.push(...(previous?.filmInfos ?? []).filter((f) => f.cinemaId === id && titles.has(f.title)));
  }
  if (r) {
    kept += old.length;
    report.push({ ...r.entry, keptPrevious: old.length });
  } else {
    const before = previous?.report.find((e) => e.cinemaId === id || e.cinema === source.cinema.name);
    if (before) report.push({ ...before, cinemaId: id });
  }
}
for (const s of all) delete s.info;

const cinemas = sources.map((s) => s.cinema).filter((c) => report.some((r) => r.cinemaId === c.id));
mkdirSync("data", { recursive: true });
writeFileSync(FILE, JSON.stringify({ generatedAt: new Date().toISOString(), cinemas, report, filmInfos, showtimes: all }, null, 2));

const failed = results.filter((r) => !r.entry.ok);
console.log(`\n${all.length} séances pour ${cinemas.length} cinémas écrites dans ${FILE}`);
if (failed.length) {
  console.error(`${failed.length} salle(s) en échec : ${failed.map((r) => r.source.cinema.name).join(", ")} (${kept} séances de la collecte précédente conservées)`);
  process.exitCode = 1;
}
