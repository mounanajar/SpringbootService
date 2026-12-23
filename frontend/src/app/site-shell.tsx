"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useLanguage, type Language } from "../lib/language";

const backgroundStorageKey = "pedago-background-image";
const backgroundChangeEvent = "pedago-background-change";
type Assignment = {
  id: string;
  role_type: "instituteur" | "professeur";
  cycle: string;
  grade: string;
  track: string;
  subject: string;
  preferred_language: Language;
  active: boolean;
};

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
  const [authChecked, setAuthChecked] = useState(false);
  const [verifiedPath, setVerifiedPath] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assignmentError, setAssignmentError] = useState("");
  const [newRole, setNewRole] = useState<"instituteur" | "professeur">("instituteur");
  const [newCycle, setNewCycle] = useState("primary");
  const text = navigation[language];

  useEffect(() => {
    if (!authenticated) {
      setAssignments([]);
      return;
    }
    let active = true;
    fetch(`${api}/api/account/assignments`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load teaching assignments");
        return response.json();
      })
      .then((result: { assignments: Assignment[] }) => {
        if (active) setAssignments(result.assignments);
      })
      .catch(() => {
        if (active) setAssignmentError(language === "ar" ? "تعذّر تحميل التكليفات." : "Could not load assignments.");
      });
    return () => { active = false; };
  }, [authenticated, language]);

  async function activateAssignment(id: string) {
    setAssignmentError("");
    try {
      const response = await fetch(`${api}/api/account/assignments/${id}/active`, {
        method: "PATCH",
        credentials: "include",
      });
      if (!response.ok) {
        setAssignmentError(language === "ar" ? "تعذّر تغيير التكليف." : "Could not switch assignment.");
        return;
      }
      const selected: Assignment = await response.json();
      setAssignments((current) => current.map((item) => ({ ...item, active: item.id === selected.id })));
      window.localStorage.setItem("pedago-language", selected.preferred_language);
      window.dispatchEvent(new CustomEvent("pedago-language-change", { detail: selected.preferred_language }));
      window.dispatchEvent(new CustomEvent("pedago-assignment-change", { detail: selected }));
    } catch {
      setAssignmentError(language === "ar" ? "تعذّر الاتصال بالخادم لتغيير التكليف." : "Could not reach the server to switch assignment.");
    }
  }

  async function addAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const response = await fetch(`${api}/api/account/assignments`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      if (!response.ok) {
        setAssignmentError(language === "ar" ? "تعذّرت إضافة التكليف." : "Could not add assignment.");
        return;
      }
      const created: Assignment = await response.json();
      setAssignments((current) => [...current, created]);
      await activateAssignment(created.id);
      formElement.reset();
    } catch {
      setAssignmentError(language === "ar" ? "تعذّر الاتصال بالخادم لإضافة التكليف." : "Could not reach the server to add assignment.");
    }
  }

  useEffect(() => {
    if (authChecked) {
      setChecking(false);
      setVerifiedPath(authenticated ? pathname : null);
      if (!authenticated && pathname !== "/") {
        const returnTo = `${window.location.pathname}${window.location.search}`;
        router.replace(`/?next=${encodeURIComponent(returnTo)}`);
      }
      return;
    }

    let active = true;
    setChecking(true);
    fetch(`${api}/api/auth/me`, { credentials: "include" })
      .then((response) => {
        if (!active) return;
        setAuthenticated(response.ok);
        setVerifiedPath(response.ok ? pathname : null);
        setChecking(false);
        setAuthChecked(true);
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
        setAuthChecked(true);
        if (pathname !== "/") {
          const returnTo = `${window.location.pathname}${window.location.search}`;
          router.replace(`/?next=${encodeURIComponent(returnTo)}`);
        }
      });
    return () => { active = false; };
  }, [authChecked, authenticated, pathname, router]);

  useEffect(() => {
    const applyBackground = () => {
      const image = window.localStorage.getItem(backgroundStorageKey);
      document.documentElement.style.setProperty(
        "--app-background-image",
        image ? `url("${image}")` : "none",
      );
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === backgroundStorageKey) applyBackground();
    };
    applyBackground();
    window.addEventListener(backgroundChangeEvent, applyBackground);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(backgroundChangeEvent, applyBackground);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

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
        {authenticated && <div className="assignment-switcher">
          <label>
            <span className="sr-only">{language === "ar" ? "التكليف النشط" : "Active teaching assignment"}</span>
            <select
              aria-label={language === "ar" ? "التكليف النشط" : "Active teaching assignment"}
              value={assignments.find((item) => item.active)?.id ?? ""}
              onChange={(event) => void activateAssignment(event.target.value)}
            >
              {assignments.map((item) => (
                <option key={item.id} value={item.id}>{item.grade} · {item.subject} · {item.track}</option>
              ))}
            </select>
          </label>
          <details className="assignment-add">
            <summary>{language === "ar" ? "+ إضافة مادة/سنة" : "+ Add subject/year"}</summary>
            <form onSubmit={addAssignment}>
              <select name="role_type" value={newRole} aria-label="Role" onChange={(event) => {
                const role = event.target.value as "instituteur" | "professeur";
                setNewRole(role);
                setNewCycle(role === "instituteur" ? "primary" : "middle");
              }}>
                <option value="instituteur">{language === "ar" ? "معلّم" : "Primary teacher"}</option>
                <option value="professeur">{language === "ar" ? "أستاذ" : "Professor"}</option>
              </select>
              <select name="cycle" value={newCycle} aria-label="Cycle" onChange={(event) => setNewCycle(event.target.value)}>
                <option value="primary">Primary</option><option value="middle">Middle</option>
                <option value="secondary">Secondary</option><option value="university">University</option>
              </select>
              <input name="grade" required maxLength={64} placeholder={language === "ar" ? "السنة أو المستوى" : "Grade"} />
              <input name="track" required maxLength={80} defaultValue="general" placeholder="Track" />
              <input name="subject" required maxLength={120} placeholder={language === "ar" ? "المادة" : "Subject"} />
              <select name="preferred_language" defaultValue={language} aria-label="Content language">
                <option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option>
              </select>
              <button type="submit">{language === "ar" ? "إضافة" : "Add"}</button>
            </form>
          </details>
          {assignmentError && <span className="assignment-error" role="alert">{assignmentError}</span>}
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
