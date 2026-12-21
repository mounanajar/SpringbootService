"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

type Account = { user: { display_name: string; role_type: string; cycle: string; grade: string; subject: string; email_verified: boolean }; subscription_status: string; credits_remaining: number; trial_ends_at: string | null; referral_code: string; referrals_pending: number; referrals_qualified: number; referral_reward_credits: number; referral_reward_cap: number };
type Usage = { id: string; delta: number; balance_after: number; reason: string; created_at: string };
type Referral = { status: string; created_at: string; qualified_at: string | null };

export default function AccountPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [usage, setUsage] = useState<Usage[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    Promise.all(["/api/account", "/api/account/usage", "/api/account/referrals"].map((path) =>
      fetch(`${api}${path}`, { credentials: "include" })
    )).then(async ([accountResponse, usageResponse, referralResponse]) => {
      if (!accountResponse.ok) throw new Error("سجّل الدخول لعرض حسابك.");
      setAccount(await accountResponse.json());
      if (usageResponse.ok) setUsage(await usageResponse.json());
      if (referralResponse.ok) setReferrals(await referralResponse.json());
    }).catch((error: Error) => setMessage(error.message));
  }, []);

  async function verifyEmail() {
    const response = await fetch(`${api}/api/auth/email-verification/request`, { method: "POST", credentials: "include" });
    const result = await response.json();
    setMessage(response.ok ? "أُرسل رمز التأكيد إلى بريدك الإلكتروني." : result.detail);
    if (response.ok) {
      const code = window.prompt("أدخل رمز التأكيد الذي وصلك بالبريد:");
      if (code) {
        const confirmation = await fetch(`${api}/api/auth/email-verification/confirm`, {
          method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const answer = await confirmation.json();
        setMessage(confirmation.ok ? "تم تأكيد بريدك الإلكتروني." : answer.detail);
      }
    }
  }

  return <main className="page-wrap">
    <section className="page-intro"><p className="eyebrow">شفافية الحساب</p><h1>حسابي والاشتراك</h1><p>عرض الرصيد، حالة التجربة، الإحالات، وخيارات الاستخدام الموسمي.</p></section>
    {message && <p className="notice">{message}</p>}
    {account && <div className="account-grid">
      <section className="card account-panel"><p className="eyebrow">ملفك</p><h2>{account.user.display_name}</h2><p>{account.user.role_type === "instituteur" ? "معلّم" : "أستاذ"} · {account.user.cycle} · {account.user.grade} · {account.user.subject}</p><p>البريد {account.user.email_verified ? "مؤكد" : "غير مؤكد"}</p>{!account.user.email_verified && <button className="secondary-button" onClick={verifyEmail}>تأكيد البريد</button>}</section>
      <section className="card account-panel"><p className="eyebrow">اشتراكك</p><h2>{account.subscription_status}</h2><p className="balance-large">{account.credits_remaining} <small>وحدة متاحة</small></p><p>نهاية التجربة: {account.trial_ends_at ? new Date(account.trial_ends_at).toLocaleDateString() : "—"} · {account.trial_ends_at ? Math.max(0, Math.ceil((new Date(account.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0} يوماً متبقياً</p><p className="muted">الدفع المباشر عبر Flouci/Konnect غير موصول بعد؛ لن يتم تحصيل أي مبلغ من هذه الصفحة.</p></section>
      <section className="card account-panel"><p className="eyebrow">الإحالات</p><h2>شارك رمزك</h2><code className="referral-code">{account.referral_code}</code><p>معلّقة: {account.referrals_pending} · مؤهلة: {account.referrals_qualified}</p><p className="muted">تُؤهّل الإحالة بعد تأكيد البريد وثلاث عمليات توليد فعلية. مكافأة الرصيد: {account.referral_reward_credits} وحدات لكل إحالة، وبحد أقصى {account.referral_reward_cap} وحدة للحساب.</p><div className="history-list">{referrals.map((item, index) => <span key={`${item.created_at}-${index}`}>{item.status} · {new Date(item.created_at).toLocaleDateString()}</span>)}</div></section>
      <section className="card account-panel"><p className="eyebrow">سجل الرصيد</p><h2>حركات الاستخدام والمكافآت</h2><div className="history-list">{usage.length ? usage.map((item) => <span key={item.id}>{item.reason} · {item.delta > 0 ? "+" : ""}{item.delta} · الرصيد {item.balance_after}</span>) : <span>لا توجد حركات بعد.</span>}</div></section>
      <section className="card account-panel season-panel"><p className="eyebrow">العام الدراسي</p><h2>باقة العام الدراسي</h2><p>الباقة السنوية المستهدفة تغطي سبتمبر–جوان. وضع التجميد الصيفي يبقي القراءة وتصدير الأرشيف، مع إيقاف التوليد المكلف.</p><span className="status-tag">summer_freeze: مدعوم في نموذج الاشتراك؛ لا يوجد تحصيل فوترة آلي بعد</span><Link href="/library">افتح أرشيفك وتصديراته ←</Link></section>
    </div>}
  </main>;
}
