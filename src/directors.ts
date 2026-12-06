/**
 * Réalisateurs : biographie (Wikipédia FR) et filmographie avec années (Wikidata).
 * Sources ouvertes, sans clé ni compte. Résultat en cache dans data/directors.json
 * (clé = nom normalisé ; null = cherché sans correspondance fiable).
 *
 * Désambiguïsation (« James Gray » = d'abord un homme politique sur Wikidata) :
 *  1. candidat dont la filmographie contient un film programmé de ce réalisateur ;
 *  2. sinon, candidat unique au métier de cinéaste dont le nom est identique.
 *
 *   npm run directors            → cherche les réalisateurs absents du cache
 *   npm run directors -- --retry → re-cherche aussi ceux restés sans correspondance
 *   npm run directors -- --limit 5 → seulement les 5 premiers (test)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { directorKey, filmKey, loadData, splitDirectors } from "../lib/data.js";

const UA = "cinemas-paris/0.1 (agregateur de seances de cinemas independants, usage non commercial)";
const CACHE_FILE = "data/directors.json";
const CONCURRENCY = 1;
/** Métiers Wikidata : réalisateur de cinéma, réalisateur, cinéaste, scénariste, documentariste, animateur. */
const FILM_JOBS = new Set(["Q2526255", "Q3455803", "Q1414443", "Q28389", "Q15978655", "Q266569", "Q1415090"]);

export interface DirectorFilm { qid: string; title: string; year: number | null }
export interface Director {
  qid: string;
  name: string;
  birthYear: number | null;
  deathYear: number | null;
  description: string | null;
  bio: string | null;
  bioLang: "fr" | "en" | null;
  photo: string | null;
  wikipediaUrl: string | null;
  wikidataUrl: string;
  filmography: DirectorFilm[];
  matchedBy: "film" | "name";
}
type Cache = Record<string, Director | null>;

const cache: Cache = existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, "utf8")) : {};
const retry = process.argv.includes("--retry");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Espace minimal entre deux requêtes vers Wikimedia (limite de débit : HTTP 429 sinon). */
const MIN_GAP_MS = 700;
let lastRequest = 0;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const wait = lastRequest + MIN_GAP_MS - Date.now();
    lastRequest = Math.max(Date.now(), lastRequest + MIN_GAP_MS);
    if (wait > 0) await sleep(wait);
    const res = await fetch(url, { ...init, headers: { "User-Agent": UA, Accept: "application/json", ...(init?.headers ?? {}) } });
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      // Respecte le délai demandé par le serveur, sinon attente croissante.
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 5000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`${url.slice(0, 80)} → HTTP ${res.status}`);
    return res.json() as Promise<T>;
  }
}

const year = (v?: string) => (v ? Number(v.replace(/^\+/, "").slice(0, 4)) || null : null);

async function search(name: string): Promise<string[]> {
  const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&type=item&limit=7&language=fr&uselang=fr&search=${encodeURIComponent(name)}`;
  const { search } = await getJson<{ search: { id: string }[] }>(url);
  return search.map((s) => s.id);
}

interface Entity {
  id: string;
  labels: Record<string, { value: string }>;
  descriptions: Record<string, { value: string }>;
  claims: Record<string, { mainsnak: { datavalue?: { value: any } } }[]>;
  sitelinks: Record<string, { title: string }>;
}
async function entities(ids: string[]): Promise<Entity[]> {
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|descriptions|claims|sitelinks&languages=fr|en|mul&sitefilter=frwiki|enwiki&ids=${ids.join("|")}`;
  const { entities } = await getJson<{ entities: Record<string, Entity> }>(url);
  return ids.map((id) => entities[id]).filter(Boolean);
}
const claimIds = (e: Entity, p: string) => (e.claims[p] ?? []).map((c) => c.mainsnak.datavalue?.value?.id).filter(Boolean) as string[];
const claimTime = (e: Entity, p: string) => year(e.claims[p]?.[0]?.mainsnak.datavalue?.value?.time);

async function filmography(qid: string): Promise<(DirectorFilm & { original: string | null })[]> {
  // Seulement les œuvres de cinéma (film, court métrage, documentaire… = sous-classes de Q11424),
  // pas les épisodes de séries ni les clips.
  const query = `SELECT ?film ?filmLabel (SAMPLE(?ot) AS ?original) (MIN(YEAR(?d)) AS ?y) WHERE {
    ?film wdt:P57 wd:${qid} ; wdt:P31/wdt:P279* wd:Q11424 .
    OPTIONAL { ?film wdt:P577 ?d }
    OPTIONAL { ?film wdt:P1476 ?ot }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en,mul". }
  } GROUP BY ?film ?filmLabel`;
  const data = await getJson<{ results: { bindings: Record<string, { value: string }>[] } }>(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`,
  );
  return data.results.bindings
    .map((b) => ({
      qid: b.film.value.split("/").pop()!,
      title: b.filmLabel?.value ?? "",
      original: b.original?.value ?? null,
      year: b.y ? Number(b.y.value) : null,
    }))
    .filter((f) => f.title && !/^Q\d+$/.test(f.title)) // sans libellé lisible
    .sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title, "fr"));
}

/** Photo et lien (résumé REST), biographie = introduction complète de l'article (texte brut). */
async function summary(lang: "fr" | "en", title: string) {
  const d = await getJson<{ extract?: string; thumbnail?: { source: string }; content_urls?: { desktop: { page: string } } }>(
    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`,
  );
  const intro = await getJson<{ query: { pages: Record<string, { extract?: string }> } }>(
    `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${encodeURIComponent(title)}`,
  );
  const lead = Object.values(intro.query.pages)[0]?.extract?.trim();
  return {
    bio: lead || d.extract || null,
    photo: d.thumbnail?.source?.split("?")[0] ?? null,
    url: d.content_urls?.desktop.page ?? null,
  };
}

async function find(name: string, titles: Set<string>): Promise<Director | null> {
  const ids = await search(name);
  if (!ids.length) return null;
  const candidates = (await entities(ids)).filter((e) => claimIds(e, "P106").some((j) => FILM_JOBS.has(j)));

  let chosen: { e: Entity; films: Awaited<ReturnType<typeof filmography>>; by: "film" | "name" } | null = null;
  for (const e of candidates.slice(0, 4)) {
    const films = await filmography(e.id);
    if (films.some((f) => titles.has(filmKey(f.title)) || (f.original && titles.has(filmKey(f.original))))) {
      chosen = { e, films, by: "film" };
      break;
    }
  }
  if (!chosen) {
    const sameName = candidates.filter((e) =>
      Object.values(e.labels).some((l) => filmKey(l.value) === filmKey(name)),
    );
    if (sameName.length === 1) chosen = { e: sameName[0], films: await filmography(sameName[0].id), by: "name" };
  }
  if (!chosen) return null;

  const { e, films, by } = chosen;
  const fr = e.sitelinks.frwiki?.title;
  const en = e.sitelinks.enwiki?.title;
  const wiki = fr ? { lang: "fr" as const, ...(await summary("fr", fr)) } : en ? { lang: "en" as const, ...(await summary("en", en)) } : null;
  return {
    qid: e.id,
    name: e.labels.fr?.value ?? e.labels.mul?.value ?? e.labels.en?.value ?? name,
    birthYear: claimTime(e, "P569"),
    deathYear: claimTime(e, "P570"),
    description: e.descriptions.fr?.value ?? null,
    bio: wiki?.bio ?? null,
    bioLang: wiki ? wiki.lang : null,
    photo: wiki?.photo ?? null,
    wikipediaUrl: wiki?.url ?? null,
    wikidataUrl: `https://www.wikidata.org/wiki/${e.id}`,
    filmography: films.map(({ original: _o, ...f }) => f),
    matchedBy: by,
  };
}

// Réalisateurs programmés, avec les titres (et titres originaux) de leurs films à l'affiche.
const { films } = loadData();
const byName = new Map<string, { name: string; titles: Set<string> }>();
for (const f of films) {
  if (!f.director) continue;
  for (const name of splitDirectors(f.director)) {
    const key = directorKey(name);
    const entry = byName.get(key) ?? { name, titles: new Set<string>() };
    entry.titles.add(filmKey(f.title));
    if (f.originalTitle) entry.titles.add(filmKey(f.originalTitle));
    byName.set(key, entry);
  }
}

// --limit N : ne traite que les N premiers réalisateurs à chercher (pour tester).
const limitArg = process.argv.indexOf("--limit");
const limit = limitArg > -1 ? Number(process.argv[limitArg + 1]) : Infinity;
const todo = [...byName.entries()].filter(([k]) => !(k in cache) || (retry && cache[k] === null)).slice(0, limit);
console.log(`${byName.size} réalisateurs programmés, ${todo.length} à chercher`);

let done = 0;
const queue = [...todo];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const [key, { name, titles }] = item;
      try {
        const d = await find(name, titles);
        cache[key] = d;
        console.log(`${d ? (d.matchedBy === "film" ? "✓" : "~") : "·"} ${name}${d ? ` → ${d.name} (${d.filmography.length} films)` : ""}`);
      } catch (err) {
        console.error(`✗ ${name} : ${err instanceof Error ? err.message : err}`);
      }
      if (++done % 20 === 0) writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
    }
  }),
);
writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
const found = [...byName.keys()].filter((k) => cache[k]).length;
console.log(`\n${found}/${byName.size} réalisateurs trouvés → ${CACHE_FILE}  (✓ par film, ~ par nom, · sans correspondance)`);
