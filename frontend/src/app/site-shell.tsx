"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Language = "fr" | "ar" | "en";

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

function isLanguage(value: string | null): value is Language {
  return value === "fr" || value === "ar" || value === "en";
}

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("fr");

  useEffect(() => {
    const savedLanguage = window.localStorage.getItem("pedago-language");
    if (isLanguage(savedLanguage)) {
      setLanguage(savedLanguage);
    } else {
      fetch(`${api}/api/auth/me`, { credentials: "include" })
        .then(async (response) => response.ok ? response.json() : null)
        .then((profile) => {
          if (isLanguage(profile?.preferred_language)) {
            window.localStorage.setItem("pedago-language", profile.preferred_language);
            setLanguage(profile.preferred_language);
          }
        })
        .catch(() => undefined);
    }

    const onLanguageChange = (event: Event) => {
      const selected = (event as CustomEvent<Language>).detail;
      if (isLanguage(selected)) setLanguage(selected);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === "pedago-language" && isLanguage(event.newValue)) {
        setLanguage(event.newValue);
      }
    };
    window.addEventListener("pedago-language-change", onLanguageChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("pedago-language-change", onLanguageChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);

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
