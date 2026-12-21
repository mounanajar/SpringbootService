"use client";

import { useEffect, useState } from "react";
import { api } from "./api";

export type Language = "fr" | "ar" | "en";

export function isLanguage(value: string | null | undefined): value is Language {
  return value === "fr" || value === "ar" || value === "en";
}

export function useLanguage() {
  const [language, setLanguage] = useState<Language>("fr");

  useEffect(() => {
    const savedLanguage = window.localStorage.getItem("pedago-language");
    if (isLanguage(savedLanguage)) {
      setLanguage(savedLanguage);
    } else {
      fetch(`${api}/api/auth/me`, { credentials: "include" })
        .then(async (response) => response.ok ? response.json() : null)
        .then((profile) => {
          if (!isLanguage(profile?.preferred_language)) return;
          window.localStorage.setItem("pedago-language", profile.preferred_language);
          setLanguage(profile.preferred_language);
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

  return language;
}
