import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif" });

export const metadata: Metadata = {
  title: "Les Indés — séances des cinémas indépendants parisiens",
  description: "Toute la programmation des cinémas indépendants de Paris, au même endroit.",
};

export const viewport: Viewport = {
  themeColor: "#0a0908",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <a className="skip" href="#contenu">Aller au contenu</a>
        <header className="masthead">
          <div className="wrap">
            <div>
              <Link href="/" className="wordmark">Les <em>Indés</em></Link>
              <div className="tagline">Les séances des cinémas indépendants parisiens</div>
            </div>
            <nav className="nav">
              <Link href="/">Séances</Link>
              <Link href="/cinemas">Cinémas</Link>
              <Link href="/carte">Carte</Link>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
