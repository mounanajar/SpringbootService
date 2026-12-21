"use client";

import Link from "next/link";
import { useEffect } from "react";
import { api } from "../lib/api";

export default function SiteShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    fetch(`${api}/api/auth/me`, { credentials: "include" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((profile) => {
        if (!profile) return;
        const language = profile.preferred_language;
        document.documentElement.lang = language;
        document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
      })
      .catch(() => undefined);
  }, []);

  return (
    <>
      <nav className="site-nav">
        <Link className="nav-brand" href="/">رفيق المعلّم والأستاذ</Link>
        <div>
          <Link href="/workspace">مساحة العمل</Link>
          <Link href="/library">مكتبتي</Link>
          <Link href="/account">حسابي</Link>
          <Link href="/feedback">ملاحظات</Link>
          <Link href="/admin">الإدارة</Link>
        </div>
      </nav>
      {children}
    </>
  );
}
