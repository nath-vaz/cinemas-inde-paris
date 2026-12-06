/** Utilitaires de dates, utilisables côté serveur comme côté navigateur. */

/** Date et heure courantes à Paris : { day: "2026-11-25", time: "14:05" }. */
export function nowInParis(): { day: string; time: string } {
  const s = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(new Date());
  const [day, time] = s.split(" ");
  return { day, time };
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const weekday = new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" });
const short = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const asDate = (day: string) => new Date(`${day}T12:00:00Z`);

/** « Aujourd'hui », « Demain », puis « mer. 26 ». */
export function dayTab(day: string, today: string): string {
  if (day === today) return "Aujourd’hui";
  if (day === addDays(today, 1)) return "Demain";
  return short.format(asDate(day)).replace(".", "");
}

/** « mercredi 26 novembre ». */
export function dayLong(day: string): string {
  return long.format(asDate(day));
}

export function weekdayName(day: string): string {
  return weekday.format(asDate(day));
}

/** « 14:05 » → « 14h05 ». */
export function hour(startsAt: string): string {
  return startsAt.slice(11, 16).replace(":", "h");
}
