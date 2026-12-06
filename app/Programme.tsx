"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Film, Seance, SiteData } from "@/lib/data";
import { addDays, dayLong, dayTab, hour, nowInParis } from "@/lib/format";
import { Poster, TimePill } from "./ui";

const PERIODS = [
  { id: "all", label: "Toute la journée", from: "00:00" },
  { id: "aprem", label: "Après 14h", from: "14:00" },
  { id: "soir", label: "Après 18h", from: "18:00" },
] as const;
type Period = (typeof PERIODS)[number]["id"];

const DAYS_SHOWN = 8;

export default function Programme({ data }: { data: SiteData }) {
  // « Maintenant » n'est connu qu'au navigateur : avant, on se cale sur la première séance.
  const [now, setNow] = useState<{ day: string; time: string } | null>(null);
  useEffect(() => setNow(nowInParis()), []);
  const today = now?.day ?? data.seances[0]?.startsAt.slice(0, 10) ?? "";

  const [day, setDay] = useState<string | null>(null);
  const [voOnly, setVoOnly] = useState(false);
  const [period, setPeriod] = useState<Period>("all");
  const [cinemaIds, setCinemaIds] = useState<string[]>([]);
  const [view, setView] = useState<"films" | "horaires">("films");
  const [showCinemas, setShowCinemas] = useState(false);

  const byArrondissement = useMemo(() => {
    const groups = new Map<string, typeof data.cinemas>();
    for (const c of [...data.cinemas].sort((a, b) => a.name.localeCompare(b.name, "fr"))) {
      groups.set(c.arrondissement, [...(groups.get(c.arrondissement) ?? []), c]);
    }
    return [...groups.entries()].sort((a, b) => parseInt(a[0]) - parseInt(b[0]));
  }, [data.cinemas]);

  // Par défaut : aujourd'hui s'il reste des séances, sinon le prochain jour programmé.
  const firstDayWithShows = useMemo(() => {
    if (!now) return today;
    const next = data.seances.find(
      (s) => s.startsAt.slice(0, 10) > now.day || (s.startsAt.slice(0, 10) === now.day && s.startsAt.slice(11, 16) >= now.time),
    );
    return next?.startsAt.slice(0, 10) ?? today;
  }, [data.seances, now, today]);
  const selectedDay = day ?? firstDayWithShows;
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i));

  const films = useMemo(() => new Map(data.films.map((f) => [f.slug, f])), [data.films]);
  const cinemas = useMemo(() => new Map(data.cinemas.map((c) => [c.id, c])), [data.cinemas]);

  const visible = useMemo(() => {
    const from = PERIODS.find((p) => p.id === period)!.from;
    return data.seances.filter((s) => {
      if (s.startsAt.slice(0, 10) !== selectedDay) return false;
      const t = s.startsAt.slice(11, 16);
      if (now && selectedDay === now.day && t < now.time) return false; // déjà commencée
      if (t < from) return false;
      if (voOnly && s.version !== "VO") return false;
      if (cinemaIds.length && !cinemaIds.includes(s.cinemaId)) return false;
      return true;
    });
  }, [data.seances, selectedDay, now, period, voOnly, cinemaIds]);

  // Regroupement film → cinéma → séances, films triés par première séance.
  const byFilm = useMemo(() => {
    const map = new Map<string, Map<string, Seance[]>>();
    for (const s of visible) {
      const venues = map.get(s.filmSlug) ?? new Map<string, Seance[]>();
      venues.set(s.cinemaId, [...(venues.get(s.cinemaId) ?? []), s]);
      map.set(s.filmSlug, venues);
    }
    return [...map.entries()];
  }, [visible]);

  const toggleCinema = (id: string) =>
    setCinemaIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const reset = () => {
    setVoOnly(false);
    setPeriod("all");
    setCinemaIds([]);
  };
  const filtered = voOnly || period !== "all" || cinemaIds.length > 0;

  return (
    <main>
      <div className="days">
        <div className="wrap days-row" role="group" aria-label="Choisir un jour">
          {days.map((d) => (
            <button key={d} className="day" aria-pressed={d === selectedDay} onClick={() => setDay(d)}>
              {dayTab(d, today)}
            </button>
          ))}
        </div>
      </div>

      <div className="wrap">
        <div className="filters">
          <div className="filter-group">
            <button className="chip" aria-pressed={voOnly} onClick={() => setVoOnly((v) => !v)}>VO uniquement</button>
          </div>
          <div className="filter-group" role="group" aria-label="Horaire">
            {PERIODS.map((p) => (
              <button key={p.id} className="chip" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
                {p.label}
              </button>
            ))}
          </div>
          <div className="filter-group">
            <button
              className="chip"
              aria-expanded={showCinemas}
              aria-controls="cinema-panel"
              aria-pressed={cinemaIds.length > 0}
              onClick={() => setShowCinemas((v) => !v)}
            >
              {cinemaIds.length ? `${cinemaIds.length} salle${cinemaIds.length > 1 ? "s" : ""}` : "Toutes les salles"} {showCinemas ? "▴" : "▾"}
            </button>
          </div>
          <div className="filter-group" role="group" aria-label="Affichage">
            <span className="filter-label">Vue</span>
            <button className="chip" aria-pressed={view === "films"} onClick={() => setView("films")}>Par film</button>
            <button className="chip" aria-pressed={view === "horaires"} onClick={() => setView("horaires")}>Par horaire</button>
          </div>
        </div>

        {showCinemas && (
          <div id="cinema-panel" className="cinema-panel">
            {byArrondissement.map(([arr, list]) => (
              <div className="arr" key={arr} role="group" aria-label={`Paris ${arr}`}>
                <span className="arr-label">{arr}</span>
                <div className="arr-chips">
                  {list.map((c) => (
                    <button key={c.id} className="chip" aria-pressed={cinemaIds.includes(c.id)} onClick={() => toggleCinema(c.id)}>
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {cinemaIds.length > 0 && (
              <button className="link-btn" onClick={() => setCinemaIds([])}>Toutes les salles</button>
            )}
          </div>
        )}

        <h1 className="day-title">{selectedDay === today ? "Aujourd’hui, " : ""}{selectedDay && dayLong(selectedDay)}</h1>
        <p className="summary">
          {visible.length} séance{visible.length > 1 ? "s" : ""} · {byFilm.length} film{byFilm.length > 1 ? "s" : ""}
          {now && selectedDay === now.day ? " à venir" : ""}
        </p>

        {visible.length === 0 ? (
          <div className="empty">
            <p>Aucune séance ne correspond{filtered ? " à ces filtres" : " pour ce jour"}.</p>
            <p className="summary">Certains cinémas publient leur programme le mardi pour la semaine suivante.</p>
            {filtered && <button className="chip" onClick={reset}>Effacer les filtres</button>}
          </div>
        ) : view === "films" ? (
          <ul className="films">
            {byFilm.map(([slug, venues]) => (
              <FilmRow key={slug} film={films.get(slug)!} venues={venues} cinemaName={(id) => cinemas.get(id)?.name ?? id} />
            ))}
          </ul>
        ) : (
          <div>
            {visible.map((s, i) => (
              <div className="slot" key={i}>
                <span className="slot-hour">{hour(s.startsAt)}</span>
                <div>
                  <Link href={`/film/${s.filmSlug}`} className="slot-film">{films.get(s.filmSlug)?.title}</Link>
                  <div className="slot-where">
                    {cinemas.get(s.cinemaId)?.name}
                    {s.version && ` · ${s.version}`}
                    {s.notes.length > 0 && ` · ${s.notes.join(", ")}`}
                    {s.bookingUrl && (
                      <> · <a href={s.bookingUrl} target="_blank" rel="noopener noreferrer">Réserver</a></>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <footer>
          Programmation de {data.cinemas.length} cinémas, mise à jour le{" "}
          {new Date(data.generatedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" })}.
          Horaires donnés à titre indicatif : vérifiez sur le site du cinéma.
        </footer>
      </div>
    </main>
  );
}

function FilmRow({ film, venues, cinemaName }: { film: Film; venues: Map<string, Seance[]>; cinemaName: (id: string) => string }) {
  return (
    <li className="film">
      <Link href={`/film/${film.slug}`} aria-hidden="true" tabIndex={-1}>
        <Poster film={film} />
      </Link>
      <div>
        <h2 className="film-title">
          <Link href={`/film/${film.slug}`}>{film.title}</Link>
        </h2>
        <p className="film-meta">
          {[
            film.director,
            film.year,
            film.runtime && `${Math.floor(film.runtime / 60)}h${String(film.runtime % 60).padStart(2, "0")}`,
          ]
            .filter(Boolean)
            .join(" · ") || " "}
        </p>
        {[...venues.entries()].map(([cinemaId, seances]) => (
          <div className="venue" key={cinemaId}>
            <Link href={`/cinema/${cinemaId}`} className="venue-name">{cinemaName(cinemaId)}</Link>
            <div className="times">
              {seances.map((s, i) => <TimePill key={i} s={s} />)}
            </div>
          </div>
        ))}
      </div>
    </li>
  );
}
