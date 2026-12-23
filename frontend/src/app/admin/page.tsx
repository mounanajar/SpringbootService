"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "../../lib/api";
import { useLanguage, type Language } from "../../lib/language";
const statuses = ["new", "in_review", "resolved", "spam"] as const;
const categories = ["bug", "pedagogy_error", "feature_request", "ux"] as const;
type FeedbackStatus = typeof statuses[number];
type FeedbackCategory = typeof categories[number] | "all";
type FeedbackItem = {
  id: string;
  email: string;
  display_name: string | null;
  category: string;
  message: string;
  status: FeedbackStatus;
  created_at: string;
};

const copy: Record<Language, Record<string, string>> = {
  fr: {
    protected: "Administration protégée", title: "Gestion des commentaires",
    description: "Seuls les messages dont l'adresse e-mail a été vérifiée apparaissent ici. Les droits d'administration sont contrôlés par le serveur.",
    adminRequired: "Connectez-vous avec un compte administrateur pour accéder à cette page.",
    loadFailed: "Impossible de charger les commentaires.", connection: "Impossible de joindre le serveur. Réessayez.",
    updateFailed: "Impossible de mettre à jour le statut.", updated: "Statut mis à jour.",
    replyFailed: "Impossible d'envoyer la réponse. Vérifiez la configuration e-mail.",
    replySent: "Réponse envoyée par e-mail.", mailConnection: "Impossible de joindre le serveur ou le service e-mail.",
    copied: "Adresse e-mail copiée.", copyFailed: "Impossible de copier l'adresse. Vous pouvez la sélectionner et la copier manuellement.",
    filter: "Filtrer par statut", all: "Tous les statuts", refresh: "Actualiser la liste", loading: "Chargement…",
    categoryFilter: "Filtrer par catégorie", allCategories: "Toutes les catégories",
    maxMessages: "{count} messages (maximum 200)", list: "Liste des commentaires", noMessages: "Aucun message correspondant.",
    details: "Détails du message", visitor: "Visiteur", copyEmail: "Copier l'e-mail", status: "Statut",
    replyByEmail: "Répondre par e-mail", replyPlaceholder: "Saisissez une réponse de 5 000 caractères maximum…",
    sendReply: "Envoyer la réponse", smtp: "L'envoi nécessite une configuration SMTP valide. N'incluez pas de données personnelles d'élèves dans la réponse.",
    chooseMessage: "Sélectionnez un message", chooseHint: "Vous pourrez modifier son statut ou répondre à son auteur.",
    new: "Nouveau", in_review: "En cours d'examen", resolved: "Résolu", spam: "Indésirable",
    bug: "Bug", pedagogy_error: "Erreur pédagogique", feature_request: "Demande de fonctionnalité", ux: "Expérience utilisateur",
  },
  ar: {
    protected: "إدارة محمية", title: "إدارة الملاحظات",
    description: "تظهر هنا الرسائل التي أكملت التحقق من البريد فقط. صلاحيات الإدارة مطبّقة على الخادم.",
    adminRequired: "تتطلب هذه الصفحة تسجيل الدخول بحساب مدير.",
    loadFailed: "تعذّر تحميل الملاحظات.", connection: "تعذّر الاتصال بالخادم. حاول مجدداً.",
    updateFailed: "تعذّر تحديث الحالة.", updated: "تم تحديث الحالة.",
    replyFailed: "تعذّر إرسال الرد. تحقق من إعدادات البريد.",
    replySent: "أُرسل الرد إلى البريد الإلكتروني.", mailConnection: "تعذّر الاتصال بالخادم أو بخدمة البريد.",
    copied: "نُسخ البريد الإلكتروني.", copyFailed: "تعذّر نسخ البريد. يمكنك تحديده ونسخه يدوياً.",
    filter: "تصفية الحالة", all: "كل الحالات", refresh: "تحديث القائمة", loading: "جارٍ التحميل…",
    categoryFilter: "تصفية حسب التصنيف", allCategories: "كل التصنيفات",
    maxMessages: "{count} رسالة كحد أقصى 200", list: "قائمة الملاحظات", noMessages: "لا توجد رسائل مطابقة.",
    details: "تفاصيل الرسالة", visitor: "زائر", copyEmail: "نسخ البريد", status: "الحالة",
    replyByEmail: "الرد عبر البريد الإلكتروني", replyPlaceholder: "اكتب رداً لا يتجاوز 5000 حرف…",
    sendReply: "إرسال الرد", smtp: "يتطلب الإرسال إعداد SMTP صالحاً في الخادم. لا تُضمّن بيانات شخصية عن التلاميذ في الرد.",
    chooseMessage: "اختر رسالة", chooseHint: "يمكنك تحديث حالتها أو الرد على صاحبها.",
    new: "جديدة", in_review: "قيد المراجعة", resolved: "تم الحل", spam: "غير مرغوب",
    bug: "خلل تقني", pedagogy_error: "خطأ تربوي", feature_request: "طلب ميزة", ux: "تجربة الاستخدام",
  },
  en: {
    protected: "Protected administration", title: "Feedback management",
    description: "Only messages with a verified email address appear here. Administrator permissions are enforced by the server.",
    adminRequired: "Sign in with an administrator account to access this page.",
    loadFailed: "Could not load feedback.", connection: "Could not connect to the server. Try again.",
    updateFailed: "Could not update the status.", updated: "Status updated.",
    replyFailed: "Could not send the reply. Check the email configuration.",
    replySent: "Reply sent by email.", mailConnection: "Could not connect to the server or email service.",
    copied: "Email address copied.", copyFailed: "Could not copy the email. Select and copy it manually.",
    filter: "Filter by status", all: "All statuses", refresh: "Refresh list", loading: "Loading…",
    categoryFilter: "Filter by category", allCategories: "All categories",
    maxMessages: "{count} messages (maximum 200)", list: "Feedback list", noMessages: "No matching messages.",
    details: "Message details", visitor: "Visitor", copyEmail: "Copy email", status: "Status",
    replyByEmail: "Reply by email", replyPlaceholder: "Write a reply of up to 5,000 characters…",
    sendReply: "Send reply", smtp: "Sending requires valid SMTP configuration on the server. Do not include pupils' personal information in replies.",
    chooseMessage: "Select a message", chooseHint: "You can update its status or reply to its author.",
    new: "New", in_review: "In review", resolved: "Resolved", spam: "Spam",
    bug: "Bug", pedagogy_error: "Pedagogy error", feature_request: "Feature request", ux: "User experience",
  },
};

export default function AdminPage() {
  const language = useLanguage();
  const text = copy[language];
  const statusLabels = {
    new: text.new,
    in_review: text.in_review,
    resolved: text.resolved,
    spam: text.spam,
  } satisfies Record<FeedbackStatus, string>;
  const categoryLabel = (category: string) => text[category] ?? category;
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [filter, setFilter] = useState<FeedbackStatus | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<FeedbackCategory>("all");
  const [selectedId, setSelectedId] = useState("");
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadItems(status = filter, category = categoryFilter) {
    setBusy(true);
    setMessage("");
    try {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status_filter", status);
      if (category !== "all") params.set("category_filter", category);
      const query = params.size ? `?${params}` : "";
      const response = await fetch(`${api}/api/feedback/admin${query}`, { credentials: "include" });
      const result = await response.json();
      if (!response.ok) {
        setItems([]);
        setMessage(response.status === 401 || response.status === 403
          ? text.adminRequired
          : result.detail ?? text.loadFailed);
        return;
      }
      setItems(result);
      setSelectedId((current) => result.some((item: FeedbackItem) => item.id === current)
        ? current
        : result[0]?.id ?? "");
    } catch {
      setMessage(text.connection);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void loadItems("all", "all"); }, []);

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
        setMessage(result.detail ?? text.updateFailed);
        return;
      }
      setItems((current) => current.map((item) => item.id === selected.id ? { ...item, status } : item));
      setMessage(text.updated);
    } catch {
      setMessage(text.connection);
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
        setMessage(result.detail ?? text.replyFailed);
        return;
      }
      setReply("");
      setMessage(text.replySent);
    } catch {
      setMessage(text.mailConnection);
    } finally {
      setBusy(false);
    }
  }

  async function copyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setMessage(text.copied);
    } catch {
      setMessage(text.copyFailed);
    }
  }

  const dateLocale = language === "fr" ? "fr-FR" : language === "ar" ? "ar-TN" : "en";
  return <main className="page-wrap" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
    <section className="page-intro">
      <p className="eyebrow">{text.protected}</p>
      <h1>{text.title}</h1>
      <p>{text.description}</p>
      <Link className="secondary-button" href="/admin/curriculum">{language === "fr" ? "Gérer les sources du programme" : language === "ar" ? "إدارة مصادر البرنامج" : "Manage curriculum sources"}</Link>
    </section>
    {message && <p className="notice" role="status">{message}</p>}
    <div className="admin-toolbar card">
      <label>{text.filter}
        <select value={filter} onChange={(event) => {
          const value = event.target.value as FeedbackStatus | "all";
          setFilter(value);
          void loadItems(value);
        }}>
          <option value="all">{text.all}</option>
          {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
        </select>
      </label>
      <label>{text.categoryFilter}
        <select value={categoryFilter} onChange={(event) => {
          const value = event.target.value as FeedbackCategory;
          setCategoryFilter(value);
          void loadItems(filter, value);
        }}>
          <option value="all">{text.allCategories}</option>
          {categories.map((category) => <option key={category} value={category}>{categoryLabel(category)}</option>)}
        </select>
      </label>
      <button className="secondary-button" disabled={busy} onClick={() => void loadItems()}>
        {busy ? text.loading : text.refresh}
      </button>
      <span className="muted">{text.maxMessages.replace("{count}", String(items.length))}</span>
    </div>
    <div className="admin-grid">
      <section className="card admin-list" aria-label={text.list}>
        {items.length ? items.map((item) => <button
          key={item.id}
          className={`admin-item ${selectedId === item.id ? "selected" : ""}`}
          onClick={() => { setSelectedId(item.id); setReply(""); }}
        >
          <span><strong>{item.display_name || item.email}</strong><small>{statusLabels[item.status]} · {categoryLabel(item.category)}</small></span>
          <span className="muted">{new Date(item.created_at).toLocaleDateString(dateLocale)}</span>
          <p>{item.message}</p>
        </button>) : <p className="muted">{busy ? text.loading : text.noMessages}</p>}
      </section>
      <section className="card admin-detail">
        {selected ? <>
          <div className="form-top">
            <div><p className="eyebrow">{text.details}</p><h2>{selected.display_name || text.visitor}</h2></div>
            <button className="secondary-button" onClick={() => void copyEmail(selected.email)}>{text.copyEmail}</button>
          </div>
          <p><a href={`mailto:${selected.email}`}>{selected.email}</a> · {categoryLabel(selected.category)} · {new Date(selected.created_at).toLocaleString(dateLocale)}</p>
          <blockquote className="admin-message">{selected.message}</blockquote>
          <label>{text.status}
            <select value={selected.status} disabled={busy} onChange={(event) => void updateStatus(event.target.value as FeedbackStatus)}>
              {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
            </select>
          </label>
          <label>{text.replyByEmail}<textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={6} maxLength={5000} placeholder={text.replyPlaceholder} /></label>
          <button className="primary" disabled={busy || !reply.trim()} onClick={sendReply}>{text.sendReply}</button>
          <small className="muted">{text.smtp}</small>
        </> : <div className="empty-output"><h2>{text.chooseMessage}</h2><p>{text.chooseHint}</p></div>}
      </section>
    </div>
  </main>;
}
