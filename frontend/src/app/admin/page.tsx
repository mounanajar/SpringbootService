"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api";
const statuses = ["new", "in_review", "resolved", "spam"] as const;
type FeedbackStatus = typeof statuses[number];
type FeedbackItem = {
  id: string;
  email: string;
  display_name: string | null;
  category: string;
  message: string;
  status: FeedbackStatus;
  created_at: string;
};

const statusLabels: Record<FeedbackStatus, string> = {
  new: "جديدة",
  in_review: "قيد المراجعة",
  resolved: "تم الحل",
  spam: "غير مرغوب",
};

export default function AdminPage() {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [filter, setFilter] = useState<FeedbackStatus | "all">("all");
  const [selectedId, setSelectedId] = useState("");
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadItems(status = filter) {
    setBusy(true);
    setMessage("");
    try {
      const query = status === "all" ? "" : `?status_filter=${encodeURIComponent(status)}`;
      const response = await fetch(`${api}/api/feedback/admin${query}`, { credentials: "include" });
      const result = await response.json();
      if (!response.ok) {
        setItems([]);
        setMessage(response.status === 401 || response.status === 403
          ? "تتطلب هذه الصفحة تسجيل الدخول بحساب مدير."
          : result.detail ?? "تعذّر تحميل الملاحظات.");
        return;
      }
      setItems(result);
      setSelectedId((current) => result.some((item: FeedbackItem) => item.id === current)
        ? current
        : result[0]?.id ?? "");
    } catch {
      setMessage("تعذّر الاتصال بالخادم. حاول مجدداً.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void loadItems("all"); }, []);

  const selected = items.find((item) => item.id === selectedId) ?? null;

  async function updateStatus(status: FeedbackStatus) {
    if (!selected) return;
    setBusy(true);
    try {
      const response = await fetch(
        `${api}/api/feedback/admin/${selected.id}?status=${encodeURIComponent(status)}`,
        { method: "PATCH", credentials: "include" },
      );
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.detail ?? "تعذّر تحديث الحالة.");
        return;
      }
      setItems((current) => current.map((item) => item.id === selected.id ? { ...item, status } : item));
      setMessage("تم تحديث الحالة.");
    } catch {
      setMessage("تعذّر الاتصال بالخادم. حاول مجدداً.");
    } finally {
      setBusy(false);
    }
  }

  async function sendReply() {
    if (!selected || !reply.trim()) return;
    setBusy(true);
    try {
      const params = new URLSearchParams({ message: reply.trim() });
      const response = await fetch(
        `${api}/api/feedback/admin/${selected.id}/reply?${params.toString()}`,
        { method: "POST", credentials: "include" },
      );
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.detail ?? "تعذّر إرسال الرد. تحقق من إعدادات البريد.");
        return;
      }
      setReply("");
      setMessage("أُرسل الرد إلى البريد الإلكتروني.");
    } catch {
      setMessage("تعذّر الاتصال بالخادم أو بخدمة البريد.");
    } finally {
      setBusy(false);
    }
  }

  async function copyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setMessage("نُسخ البريد الإلكتروني.");
    } catch {
      setMessage("تعذّر نسخ البريد. يمكنك تحديده ونسخه يدوياً.");
    }
  }

  return <main className="page-wrap">
    <section className="page-intro">
      <p className="eyebrow">إدارة محمية</p>
      <h1>إدارة الملاحظات</h1>
      <p>تظهر هنا الرسائل التي أكملت التحقق من البريد فقط. صلاحيات الإدارة مطبّقة على الخادم.</p>
    </section>
    {message && <p className="notice" role="status">{message}</p>}
    <div className="admin-toolbar card">
      <label>تصفية الحالة
        <select value={filter} onChange={(event) => {
          const value = event.target.value as FeedbackStatus | "all";
          setFilter(value);
          void loadItems(value);
        }}>
          <option value="all">كل الحالات</option>
          {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
        </select>
      </label>
      <button className="secondary-button" disabled={busy} onClick={() => void loadItems()}>
        {busy ? "جارٍ التحميل…" : "تحديث القائمة"}
      </button>
      <span className="muted">{items.length} رسالة كحد أقصى 200</span>
    </div>
    <div className="admin-grid">
      <section className="card admin-list" aria-label="قائمة الملاحظات">
        {items.length ? items.map((item) => <button
          key={item.id}
          className={`admin-item ${selectedId === item.id ? "selected" : ""}`}
          onClick={() => { setSelectedId(item.id); setReply(""); }}
        >
          <span><strong>{item.display_name || item.email}</strong><small>{statusLabels[item.status]} · {item.category}</small></span>
          <span className="muted">{new Date(item.created_at).toLocaleDateString()}</span>
          <p>{item.message}</p>
        </button>) : <p className="muted">{busy ? "جارٍ التحميل…" : "لا توجد رسائل مطابقة."}</p>}
      </section>
      <section className="card admin-detail">
        {selected ? <>
          <div className="form-top">
            <div><p className="eyebrow">تفاصيل الرسالة</p><h2>{selected.display_name || "زائر"}</h2></div>
            <button className="secondary-button" onClick={() => void copyEmail(selected.email)}>نسخ البريد</button>
          </div>
          <p><a href={`mailto:${selected.email}`}>{selected.email}</a> · {selected.category} · {new Date(selected.created_at).toLocaleString()}</p>
          <blockquote className="admin-message">{selected.message}</blockquote>
          <label>الحالة
            <select value={selected.status} disabled={busy} onChange={(event) => void updateStatus(event.target.value as FeedbackStatus)}>
              {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
            </select>
          </label>
          <label>الرد عبر البريد الإلكتروني<textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={6} maxLength={5000} placeholder="اكتب رداً لا يتجاوز 5000 حرف…" /></label>
          <button className="primary" disabled={busy || !reply.trim()} onClick={sendReply}>إرسال الرد</button>
          <small className="muted">يتطلب الإرسال إعداد SMTP صالحاً في الخادم. لا تُضمّن بيانات شخصية عن التلاميذ في الرد.</small>
        </> : <div className="empty-output"><h2>اختر رسالة</h2><p>يمكنك تحديث حالتها أو الرد على صاحبها.</p></div>}
      </section>
    </div>
  </main>;
}
