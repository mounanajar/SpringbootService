import type { Metadata } from "next";
import SiteShell from "./site-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "رفيق المعلّم والأستاذ",
  description: "فضاء بيداغوجي آمن للمعلّمين والأساتذة في تونس",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><SiteShell>{children}</SiteShell></body></html>;
}
