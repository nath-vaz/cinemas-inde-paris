import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page introuvable | Les Indés" };

export default function NotFound() {
  return (
    <main id="contenu" className="wrap notfound">
      <p className="code credit">404</p>
      <h1>Cette séance n’existe pas</h1>
      <p>Le film, la salle ou la page que vous cherchez n’est pas, ou plus, à l’affiche.</p>
      <div className="empty-actions">
        <Link href="/" className="chip chip-primary">Voir les séances du jour</Link>
        <Link href="/cinemas" className="chip">Tous les cinémas</Link>
        <Link href="/carte" className="chip">La carte</Link>
      </div>
    </main>
  );
}
