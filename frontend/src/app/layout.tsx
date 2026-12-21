import type { Metadata } from "next";
import SiteShell from "./site-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Compagnon pédagogique",
  description: "Un espace pédagogique sécurisé pour les enseignants en Tunisie.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr" dir="ltr"><body><SiteShell>{children}</SiteShell></body></html>;
}
