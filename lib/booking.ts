/** Fonctions utilisables côté navigateur comme côté serveur (aucun accès au disque). */

const TICKETING = /ticketingcine|cine\.boutique|cotecine|\/reserver|\/r\/\d|achat\.|billetterie|reservation|cineoffice|\/resa/i;

/**
 * Où mène le lien d'une séance : à la billetterie (réservation directe), ou à la page du film
 * sur le site du cinéma (Grand Action, Studio 28, Club de l'Étoile : pas de billetterie publique).
 */
export function bookingKind(url: string): "billetterie" | "cinema" {
  return TICKETING.test(url) ? "billetterie" : "cinema";
}

/** Certaines billetteries nomment la salle « 2 » : on l'écrit « salle 2 » pour qu'elle se lise seule. */
export function roomLabel(room: string | null): string | null {
  if (!room) return null;
  return /^\d+$/.test(room.trim()) ? `salle ${room.trim()}` : room;
}

/**
 * Affiche en taille raisonnable. Les affiches d'Allociné (acsta.net) sont servies en grand
 * format (jusqu'à 1 200 px, ~300 Ko) alors qu'on les affiche à 60-150 px : le serveur accepte
 * une variante 310×420 (~30 Ko). Les URL déjà dimensionnées (c_…, r_…) ne sont pas touchées.
 */
export function posterSrc(url: string): string {
  const m = url.match(/^(https:\/\/[a-z0-9.-]*acsta\.net)\/((?:img|pictures)\/.+)$/i);
  return m ? `${m[1]}/c_310_420/${m[2]}` : url;
}
