"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Film, Seance, SiteData } from "@/lib/data";
import { bookingKind, roomLabel } from "@/lib/booking";
import { addDays, dayLong, dayTab, hour, nowInParis } from "@/lib/format";
import { Poster, TimePill } from "./ui";

const PERIODS = [
  { id: "all", label: "Journée", from: "00:00" },
  { id: "aprem", label: "Après 14h", from: "14:00" },
  { id: "soir", label: "Après 18h", from: "18:00" },
] as const;
type Period = (typeof PERIODS)[number]["id"];

const DAYS_SHOWN = 8;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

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

  // Message d'état vide : dit précisément ce qui a été demandé, puis propose une issue.
  const dayWord = selectedDay === today ? "aujourd’hui" : `le ${selectedDay && dayLong(selectedDay)}`;
  const asked = [
    voOnly && "en VO",
    period !== "all" && PERIODS.find((p) => p.id === period)!.label.toLowerCase(),
    cinemaIds.length > 0 && (cinemaIds.length === 1 ? "dans cette salle" : "dans ces salles"),
  ].filter(Boolean);
  const emptyMessage = filtered ? `Aucune séance ${asked.join(", ")} ${dayWord}.` : `Aucune séance publiée ${dayWord}.`;
  const tomorrow = selectedDay ? addDays(selectedDay, 1) : "";
  const canGoNext = days.includes(tomorrow);

  return (
    <main id="contenu">
      <a className="skip" href="#liste">Aller directement aux séances</a>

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
          <div className="seg seg-period" role="group" aria-label="Moment de la journée">
            {PERIODS.map((p) => (
              <button key={p.id} className="chip" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
                {p.label}
              </button>
            ))}
          </div>
          <button
            className="chip toggle"
            aria-pressed={voOnly}
            aria-label="Version originale uniquement"
            onClick={() => setVoOnly((v) => !v)}
          >
            VO
          </button>
          <button
            className="chip"
            aria-expanded={showCinemas}
            aria-controls="cinema-panel"
            data-active={cinemaIds.length > 0}
            onClick={() => setShowCinemas((v) => !v)}
          >
            Salles{cinemaIds.length > 0 ? ` (${cinemaIds.length})` : ""} <span aria-hidden="true">{showCinemas ? "▴" : "▾"}</span>
          </button>
        </div>

        {showCinemas && (
          <div id="cinema-panel" className="cinema-panel" onKeyDown={(e) => e.key === "Escape" && setShowCinemas(false)}>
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
            <div className="panel-foot">
              {cinemaIds.length > 0 ? (
                <button className="link-btn" aria-label="Effacer la sélection de salles" onClick={() => setCinemaIds([])}>Effacer</button>
              ) : (
                <span />
              )}
              <button className="chip chip-primary" onClick={() => setShowCinemas(false)}>
                {visible.length > 0 ? `Voir ${plural(visible.length, "séance")}` : "Aucune séance · fermer"}
              </button>
            </div>
          </div>
        )}

        <h1 className="day-title">{selectedDay === today ? "Aujourd’hui, " : ""}{selectedDay && dayLong(selectedDay)}</h1>
        <div className="list-head">
          <p className="summary" aria-live="polite">
            {plural(visible.length, "séance")} · {plural(byFilm.length, "film")}
            {now && selectedDay === now.day ? " à venir" : ""}
          </p>
          <div className="seg seg-view" role="group" aria-label="Affichage">
            <button className="chip" aria-pressed={view === "films"} onClick={() => setView("films")}>Films</button>
            <button className="chip" aria-pressed={view === "horaires"} onClick={() => setView("horaires")}>Horaires</button>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="empty" role="status">
            <p className="empty-title">{emptyMessage}</p>
            {!filtered && <p className="summary">Les cinémas publient leur programme semaine par semaine, souvent le mardi.</p>}
            <div className="empty-actions">
              {filtered && <button className="chip chip-primary" onClick={reset}>Effacer les filtres</button>}
              {canGoNext && <button className="chip" onClick={() => setDay(tomorrow)}>Voir {dayLong(tomorrow)}</button>}
            </div>
          </div>
        ) : view === "films" ? (
          <ul className="films" id="liste" tabIndex={-1}>
            {byFilm.map(([slug, venues]) => (
              <FilmRow key={slug} film={films.get(slug)!} venues={venues} cinemaName={(id) => cinemas.get(id)?.name ?? id} />
            ))}
          </ul>
        ) : (
          <div id="liste" tabIndex={-1}>
            {visible.map((s, i) => {
              const film = films.get(s.filmSlug);
              const cinema = cinemas.get(s.cinemaId);
              const kind = s.bookingUrl ? bookingKind(s.bookingUrl) : null;
              const meta = [cinema?.name, s.version, roomLabel(s.room), ...s.notes].filter(Boolean).join(" · ");
              return (
                <div className="slot" key={i}>
                  <span className="slot-hour">{hour(s.startsAt)}</span>
                  <div>
                    <Link href={`/film/${s.filmSlug}`} className="slot-film">{film?.title}</Link>
                    <div className="slot-where">{meta}</div>
                    {s.bookingUrl && (
                      <a
                        className="book"
                        href={s.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Réserver ${film?.title}, ${hour(s.startsAt)}, ${cinema?.name}${kind === "cinema" ? " (page du film sur le site du cinéma)" : ""}, s’ouvre dans un nouvel onglet`}
                      >
                        {kind === "cinema" ? "Voir sur le site du cinéma" : "Réserver"} <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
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
            .join(" · ") || " "}
        </p>
        {[...venues.entries()].map(([cinemaId, seances]) => (
          <div className="venue" key={cinemaId}>
            <Link href={`/cinema/${cinemaId}`} className="venue-name">{cinemaName(cinemaId)}</Link>
            <div className="times">
              {seances.map((s, i) => <TimePill key={i} s={s} label={`${film.title}, ${cinemaName(cinemaId)}`} />)}
            </div>
          </div>
        ))}
      </div>
    </li>
  );
}
