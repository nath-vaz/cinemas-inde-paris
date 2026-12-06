import type { Film, Seance } from "@/lib/data";
import { bookingKind, posterSrc, roomLabel } from "@/lib/booking";
import { hour } from "@/lib/format";

/** « Le Corset » → « LC » ; « 15/18 » → « 1 ». Sert de repère quand il n'y a pas d'affiche. */
function initials(title: string): string {
  const words = title.replace(/^(le|la|les|l’|l'|un|une|the)\s+/i, "").split(/[\s’'-]+/).filter(Boolean);
  return words.slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("");
}

export function Poster({ film, className = "poster" }: { film: Film; className?: string }) {
  if (!film.posterUrl) {
    return (
      <div className={`${className} poster-empty`} aria-hidden="true">
        <span className="pe-initial">{initials(film.title)}</span>
        <span className="pe-title">{film.title}</span>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={posterSrc(film.posterUrl)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />;
}

/**
 * Une séance : heure, version, mentions ; lien vers la réservation.
 * `label` (« Paper Tiger, Le Balzac ») complète le nom accessible du lien, qui sinon se
 * réduirait à « 13h30 VO » pour un lecteur d'écran.
 */
export function TimePill({ s, label }: { s: Seance; label?: string }) {
  const kind = s.bookingUrl ? bookingKind(s.bookingUrl) : null;
  const content = (
    <>
      <span className="h">{hour(s.startsAt)}</span>
      {s.version && <span className="v">{s.version}</span>}
      {s.notes.slice(0, 2).map((n) => (
        <span className="tag" key={n}>{n}</span>
      ))}
      {kind === "cinema" && <span className="ext" aria-hidden="true">↗</span>}
    </>
  );
  const room = roomLabel(s.room);
  const title = [room, ...s.notes].filter(Boolean).join(" · ") || undefined;
  if (!s.bookingUrl) return <span className="time" title={title}>{content}</span>;

  const details = [s.version, room, ...s.notes].filter(Boolean).join(", ");
  const spoken = [label, hour(s.startsAt), details].filter(Boolean).join(", ");
  const where = kind === "cinema" ? " (page du film sur le site du cinéma)" : "";
  return (
    <a
      className="time"
      href={s.bookingUrl}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      aria-label={`Réserver : ${spoken}${where}, s’ouvre dans un nouvel onglet`}
    >
      {content}
    </a>
  );
}
