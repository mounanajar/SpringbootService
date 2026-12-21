"use client";

import Link from "next/link";
import { useLanguage, type Language } from "../lib/language";

const navigation: Record<Language, { brand: string; workspace: string; library: string; account: string; feedback: string; admin: string }> = {
  fr: {
    brand: "Compagnon pédagogique",
    workspace: "Espace de travail",
    library: "Ma bibliothèque",
    account: "Mon compte",
    feedback: "Commentaires",
    admin: "Administration",
  },
  ar: {
    brand: "رفيق المعلّم والأستاذ",
    workspace: "مساحة العمل",
    library: "مكتبتي",
    account: "حسابي",
    feedback: "ملاحظات",
    admin: "الإدارة",
  },
  en: {
    brand: "Teacher's Pedagogical Companion",
    workspace: "Workspace",
    library: "My library",
    account: "My account",
    feedback: "Feedback",
    admin: "Administration",
  },
};

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const language = useLanguage();
  const text = navigation[language];
  return (
    <>
      <nav className="site-nav" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
        <Link className="nav-brand" href="/">{text.brand}</Link>
        <div>
          <Link href="/workspace">{text.workspace}</Link>
          <Link href="/library">{text.library}</Link>
          <Link href="/account">{text.account}</Link>
          <Link href="/feedback">{text.feedback}</Link>
          <Link href="/admin">{text.admin}</Link>
        </div>
      </nav>
      {children}
    </>
  );
}
