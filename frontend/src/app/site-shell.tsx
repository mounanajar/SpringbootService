"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useLanguage, type Language } from "../lib/language";

const navigation: Record<Language, {
  brand: string;
  workspace: string;
  library: string;
  account: string;
  feedback: string;
  admin: string;
  login: string;
  checking: string;
  loginRequired: string;
}> = {
  fr: {
    brand: "Compagnon pédagogique",
    workspace: "Espace de travail",
    library: "Ma bibliothèque",
    account: "Mon compte",
    feedback: "Commentaires",
    admin: "Administration",
    login: "Se connecter",
    checking: "Vérification de la connexion…",
    loginRequired: "Connectez-vous pour accéder à cette page.",
  },
  ar: {
    brand: "رفيق المعلّم والأستاذ",
    workspace: "مساحة العمل",
    library: "مكتبتي",
    account: "حسابي",
    feedback: "ملاحظات",
    admin: "الإدارة",
    login: "تسجيل الدخول",
    checking: "جارٍ التحقق من تسجيل الدخول…",
    loginRequired: "سجّل الدخول للوصول إلى هذه الصفحة.",
  },
  en: {
    brand: "Teacher's Pedagogical Companion",
    workspace: "Workspace",
    library: "My library",
    account: "My account",
    feedback: "Feedback",
    admin: "Administration",
    login: "Sign in",
    checking: "Checking your sign-in…",
    loginRequired: "Sign in to access this page.",
  },
};

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const language = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [verifiedPath, setVerifiedPath] = useState<string | null>(null);
  const text = navigation[language];

  useEffect(() => {
    let active = true;
    setChecking(true);
    fetch(`${api}/api/auth/me`, { credentials: "include" })
      .then((response) => {
        if (!active) return;
        setAuthenticated(response.ok);
        setVerifiedPath(response.ok ? pathname : null);
        setChecking(false);
        if (!response.ok && pathname !== "/") {
          const returnTo = `${window.location.pathname}${window.location.search}`;
          router.replace(`/?next=${encodeURIComponent(returnTo)}`);
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthenticated(false);
        setVerifiedPath(null);
        setChecking(false);
        if (pathname !== "/") {
          const returnTo = `${window.location.pathname}${window.location.search}`;
          router.replace(`/?next=${encodeURIComponent(returnTo)}`);
        }
      });
    return () => { active = false; };
  }, [pathname, router]);

  useEffect(() => {
    const handleAuthChange = (event: Event) => {
      const nextState = (event as CustomEvent<boolean>).detail;
      if (typeof nextState !== "boolean") return;
      setAuthenticated(nextState);
      if (!nextState) {
        setVerifiedPath(null);
        if (pathname !== "/") router.replace("/");
      }
    };
    window.addEventListener("pedago-auth-change", handleAuthChange);
    return () => window.removeEventListener("pedago-auth-change", handleAuthChange);
  }, [pathname, router]);

  const pageAuthorized = pathname === "/" || (authenticated && verifiedPath === pathname);
  return (
    <>
      <nav className="site-nav" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
        <Link className="nav-brand" href="/">{text.brand}</Link>
        {authenticated && <div>
            <Link href="/workspace">{text.workspace}</Link>
            <Link href="/library">{text.library}</Link>
            <Link href="/account">{text.account}</Link>
            <Link href="/feedback">{text.feedback}</Link>
            <Link href="/admin">{text.admin}</Link>
          </div>}
        {!authenticated && pathname !== "/" && !checking && (
          <Link href={`/?next=${encodeURIComponent(pathname)}`}>{text.login}</Link>
        )}
      </nav>
      {pageAuthorized
        ? children
        : <main className="page-wrap" lang={language} dir={language === "ar" ? "rtl" : "ltr"} aria-live="polite">
            <p className="notice">{checking || authenticated ? text.checking : text.loginRequired}</p>
          </main>}
    </>
  );
}
