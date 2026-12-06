import type { Film, Seance } from "@/lib/data";
import { hour } from "@/lib/format";

export function Poster({ film, className = "poster" }: { film: Film; className?: string }) {
  if (!film.posterUrl) {
    return (
      <div className={`${className} poster-empty`} aria-hidden="true">
        {film.title.charAt(0)}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={film.posterUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />;
}

/** Une séance : heure, version, éventuelle mention ; lien vers la réservation. */
export function TimePill({ s }: { s: Seance }) {
  const content = (
    <>
      {hour(s.startsAt)}
      {s.version && <span className="v">{s.version}</span>}
      {s.notes[0] && <span className="tag">{s.notes[0]}</span>}
    </>
  );
  const title = [s.room, ...s.notes].filter(Boolean).join(" · ") || undefined;
  return s.bookingUrl ? (
    <a className="time" href={s.bookingUrl} target="_blank" rel="noopener noreferrer" title={title}>
      {content}
    </a>
  ) : (
    <span className="time" title={title}>{content}</span>
  );
}
