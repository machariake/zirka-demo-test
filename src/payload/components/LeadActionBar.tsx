"use client";

import { useId, useState } from "react";
import { useAllFormFields, useAuth, useDocumentInfo, useForm } from "@payloadcms/ui";
import { LEAD_STAGES } from "../fields/lead";

type StatusNotice = { tone: "ok" | "error" | "info"; text: string } | null;

type ActivityEntry = {
  kind: "email" | "note";
  meta: string | null;
  subject: string | null;
  body: string;
};

const US_TZ = "America/New_York";

/**
 * Normalize phone numbers for WhatsApp (wa.me), Call (tel:+), and SMS (sms:+).
 * Zirka is based in Atlanta, GA — if a US client enters a standard 10-digit
 * North American number without a country code (e.g. (678) 555-1234), prepend 1.
 * International numbers with + or country codes pass through untouched.
 */
const normalizeDialDigits = (raw: string): string => {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  if (!trimmed.startsWith("+") && /^[2-9]\d{9}$/.test(digits)) {
    return `1${digits}`;
  }
  return digits;
};

const normalizeUrl = (raw: string) => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
};

const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ZL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatReceived = (iso: unknown): string | null => {
  if (typeof iso !== "string" || !iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const formatted = d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: US_TZ,
  });
  const diffDays = Math.floor((Date.now() - d.getTime()) / 86400000);
  const rel =
    diffDays <= 0
      ? "today"
      : diffDays === 1
        ? "yesterday"
        : diffDays < 30
          ? `${diffDays} days ago`
          : null;
  return rel ? `${formatted} ET (${rel})` : `${formatted} ET`;
};

const formatFollowUp = (iso: string): { label: string; overdue: boolean } | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return { label, overdue: d.getTime() <= endOfToday.getTime() };
};

const parseActivity = (raw: string): ActivityEntry[] => {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  return trimmed
    .split(/\r?\n\s*---\s*\r?\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block.split(/\r?\n/);
      let meta: string | null = null;
      let kind: "email" | "note" = "note";
      let subject: string | null = null;
      let idx = 0;

      const headerMatch = lines[0]?.match(/^\[(.+?)\]$/);
      if (headerMatch) {
        meta = headerMatch[1];
        if (/email sent/i.test(meta)) kind = "email";
        idx = 1;
      }

      if (lines[idx] && /^Subject:\s*/i.test(lines[idx])) {
        subject = lines[idx].replace(/^Subject:\s*/i, "").trim();
        kind = "email";
        idx += 1;
      }

      const body = lines.slice(idx).join("\n").trim();
      return { kind, meta, subject, body: body || block };
    });
};

/**
 * Executive Lead Workspace at the top of every Enquiry and Quote Request detail page:
 * - Dark-emerald branded profile header with avatar, received timestamp, stage & contact chips
 * - Clean Client Message reader with copy action
 * - 1-click outreach actions (Direct Email with BCC, Email App, WhatsApp, Text/SMS, Call, Copy, Print, Close/Reopen)
 * - Horizontal pipeline stepper + follow-up presets + instant timestamped Quick Note composer
 * - Chronological Activity & Sent Replies timeline
 */
export default function LeadActionBar() {
  const { id, collectionSlug, data, initialData } = useDocumentInfo();
  const { user } = useAuth<{ name?: string | null; email?: string | null }>();
  const { setModified } = useForm();
  const col = collectionSlug === "quotes" ? "quotes" : "submissions";

  const [fields, dispatch] = useAllFormFields();
  const lead = {
    name: String(fields?.name?.value ?? ""),
    email: String(fields?.email?.value ?? ""),
    phone: String(fields?.phone?.value ?? ""),
    company: String(fields?.company?.value ?? ""),
    website: String(fields?.website?.value ?? ""),
    kind: String(fields?.kind?.value ?? "enquiry"),
    goal: String(fields?.goal?.value ?? ""),
    budget: String(fields?.budget?.value ?? ""),
    plan: String(fields?.plan?.value ?? ""),
    timeline: String(fields?.timeline?.value ?? ""),
    message: String(fields?.message?.value ?? fields?.details?.value ?? ""),
    notes: String(fields?.notes?.value ?? ""),
    status: String(fields?.status?.value ?? "new"),
    followUp: String(fields?.followUp?.value ?? ""),
    dealValue:
      fields?.dealValue?.value != null && fields?.dealValue?.value !== "" ? Number(fields.dealValue.value) : null,
  };

  const [composerOpen, setComposerOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [quickNote, setQuickNote] = useState("");
  const [sending, setSending] = useState(false);
  const [savingQuick, setSavingQuick] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [notice, setNotice] = useState<StatusNotice>(null);

  const composerId = useId();
  const subjectId = useId();
  const messageId = useId();
  const noteId = useId();

  if (!id) return null;

  const createdAt =
    (data as Record<string, unknown> | undefined)?.createdAt ??
    (initialData as Record<string, unknown> | undefined)?.createdAt;
  const receivedLabel = formatReceived(createdAt);
  const followUpInfo = formatFollowUp(lead.followUp);
  const activity = parseActivity(lead.notes);
  const repliedCount = activity.filter((e) => e.kind === "email").length;

  const firstName = lead.name.trim().split(/\s+/)[0] || "there";
  const isAudit = col === "submissions" && lead.kind === "audit";
  const stages = col === "quotes" ? LEAD_STAGES.quote : LEAD_STAGES.enquiry;
  const currentStageLabel = stages.find((s) => s.value === lead.status)?.label ?? lead.status;
  const phoneDigits = normalizeDialDigits(lead.phone);
  const websiteHref = normalizeUrl(lead.website);

  const defaultSubject = isAudit
    ? `Your Free Marketing Audit — ${lead.company || "Zirka Digital Solutions"}`
    : col === "quotes"
      ? `Your Quote Request — ${lead.plan || lead.company || "Zirka Digital Solutions"}`
      : `Re: Your enquiry with Zirka Digital Solutions`;

  const templates = [
    {
      label: "Quick Reply + Book Call",
      subject: defaultSubject,
      body: `Hi ${firstName},\n\nThanks for reaching out to Zirka Digital Solutions${lead.company ? ` regarding ${lead.company}` : ""}. I reviewed your note and would love to walk you through the best next steps.\n\nYou can pick a convenient time for a quick 15-minute discovery call here:\nhttps://zirkadigitalsolutions.com/book\n\nOr simply reply with a couple of times that work best for you.\n\nBest regards,\nZirka Digital Solutions`,
    },
    {
      label: "Audit Findings Ready",
      subject: `Your Free Marketing Audit Findings — ${lead.company || firstName}`,
      body: `Hi ${firstName},\n\nWe finished reviewing ${lead.website || "your website and digital presence"} and identified a few quick wins that can increase your leads right away:\n\n1. \n2. \n3. \n\nWould you like to hop on a brief call this week so I can walk you through the full roadmap?\nhttps://zirkadigitalsolutions.com/book\n\nBest regards,\nZirka Digital Solutions`,
    },
    {
      label: "Proposal & Pricing",
      subject: `Next Steps & Pricing — ${lead.company || "Zirka Digital Solutions"}`,
      body: `Hi ${firstName},\n\nFollowing up on your request${lead.plan ? ` for ${lead.plan}` : ""}. Based on what you shared, here is our recommended package and timeline:\n\n- Recommended plan: \n- Timeline to launch: 24–48 hours after kickoff\n\nLet me know if you have any questions or if you're ready to get started!\n\nBest regards,\nZirka Digital Solutions`,
    },
  ];

  const openComposer = () => {
    setComposerOpen((open) => {
      const next = !open;
      if (next && !subject && !replyBody) {
        const pick = isAudit ? templates[1] : templates[0];
        setSubject(pick.subject);
        setReplyBody(pick.body);
      }
      return next;
    });
  };

  const applyTemplate = (t: (typeof templates)[number]) => {
    setSubject(t.subject);
    setReplyBody(t.body);
  };

  const quickPatch = async (patch: Record<string, unknown>, successText: string) => {
    if (savingQuick) return;
    setSavingQuick(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/${col}/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string };
        setNotice({ tone: "error", text: err.message ?? "Could not save change." });
        return;
      }
      for (const [path, value] of Object.entries(patch)) {
        dispatch({ type: "UPDATE", path, value });
      }
      setModified?.(false);
      setNotice({ tone: "ok", text: successText });
    } catch {
      setNotice({ tone: "error", text: "Network error — could not save change." });
    } finally {
      setSavingQuick(false);
    }
  };

  const setFollowUpDays = (daysFromNow: number | null) => {
    if (daysFromNow === null) {
      quickPatch({ followUp: null }, "Follow-up reminder cleared.");
      return;
    }
    const target = new Date();
    target.setDate(target.getDate() + daysFromNow);
    target.setHours(12, 0, 0, 0);
    const label = target.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    quickPatch({ followUp: target.toISOString() }, `Follow-up scheduled for ${label}.`);
  };

  const saveQuickNote = async () => {
    const trimmed = quickNote.trim();
    if (!trimmed || savingQuick) return;
    const stamp = new Date().toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: US_TZ,
    });
    const who = user?.name?.trim() || user?.email?.trim() || "Staff";
    const entry = `[${stamp} ET — ${who}]\n${trimmed}`;
    const nextNotes = lead.notes.trim() ? `${entry}\n\n---\n\n${lead.notes.trim()}` : entry;
    await quickPatch({ notes: nextNotes }, "Note added to Activity.");
    setQuickNote("");
  };

  const sendDirectReply = async () => {
    if (sending) return;
    setSending(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/${col}/${id}/reply`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message: replyBody }),
      });
      const resData = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: string;
        notes?: string;
        message?: string;
      };
      if (!res.ok) {
        setNotice({ tone: "error", text: resData.message ?? `Could not send email (${res.status}).` });
        return;
      }
      if (resData.status) dispatch({ type: "UPDATE", path: "status", value: resData.status });
      if (typeof resData.notes === "string") dispatch({ type: "UPDATE", path: "notes", value: resData.notes });
      setModified?.(false);
      setNotice({ tone: "ok", text: resData.message ?? "Email sent and logged to Activity." });
      setComposerOpen(false);
      setReplyBody("");
    } catch {
      setNotice({ tone: "error", text: "Could not reach the server. Please try again." });
    } finally {
      setSending(false);
    }
  };

  const copyEmail = async () => {
    if (!lead.email) return;
    try {
      await navigator.clipboard.writeText(lead.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice({ tone: "info", text: `Email: ${lead.email}` });
    }
  };

  const copyMessage = async () => {
    if (!lead.message.trim()) return;
    try {
      await navigator.clipboard.writeText(lead.message.trim());
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      setNotice({ tone: "info", text: "Could not copy message." });
    }
  };

  const outreachGreeting = encodeURIComponent(
    `Hi ${firstName}, thanks for reaching out to Zirka Digital Solutions${lead.company ? ` about ${lead.company}` : ""}! When is a good time to chat?`
  );
  const mailtoHref = lead.email
    ? `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(defaultSubject)}&body=${encodeURIComponent(`Hi ${firstName},\n\nThanks for contacting Zirka Digital Solutions.\n\n`)}`
    : null;

  const isClosed = lead.status === "closed";

  return (
    <section className="zk-lead-workspace" aria-label="Lead workspace and quick actions">
      {/* Branded dark-emerald profile banner */}
      <div className="zk-lead-hero">
        <div className="zk-lead-hero__left">
          <div className="zk-lead-avatar" aria-hidden="true">
            {initialsOf(lead.name || lead.company)}
          </div>
          <div className="zk-lead-identity">
            <div className="zk-lead-identity__eyebrow">
              <span className="zk-lead-pill zk-lead-pill--kind">
                {col === "quotes" ? "Quote Request" : isAudit ? "Free Audit Request" : "Website Enquiry"}
              </span>
              <span className="zk-lead-id">#{String(id)}</span>
              {receivedLabel && <span className="zk-lead-received">Received {receivedLabel}</span>}
            </div>
            <h2 className="zk-lead-hero__name">
              {lead.name || "Unnamed Lead"}
              {lead.company && <span className="zk-lead-hero__company"> · {lead.company}</span>}
            </h2>
            <div className="zk-lead-meta-row">
              {lead.email && (
                <a className="zk-lead-meta-link" href={mailtoHref ?? `mailto:${lead.email}`}>
                  {lead.email}
                </a>
              )}
              {lead.phone && phoneDigits.length >= 7 && (
                <a className="zk-lead-meta-link" href={`tel:+${phoneDigits}`}>
                  {lead.phone}
                </a>
              )}
              {websiteHref && (
                <a className="zk-lead-meta-link" href={websiteHref} target="_blank" rel="noopener noreferrer">
                  {websiteHref.replace(/^https?:\/\//i, "").replace(/\/$/, "")} ↗
                </a>
              )}
              {lead.budget && <span className="zk-lead-meta-tag">Budget: {lead.budget}</span>}
              {lead.plan && <span className="zk-lead-meta-tag">Plan: {lead.plan}</span>}
              {lead.goal && <span className="zk-lead-meta-tag">Goal: {lead.goal}</span>}
              {lead.timeline && <span className="zk-lead-meta-tag">Timeline: {lead.timeline}</span>}
              {lead.dealValue != null && lead.dealValue > 0 && (
                <span className="zk-lead-meta-tag zk-lead-meta-tag--won">
                  Deal: ${lead.dealValue.toLocaleString("en-US")}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="zk-lead-hero__right">
          <span
            className={`zk-lead-stage-badge zk-lead-stage-badge--${
              lead.status === "new" ? "new" : lead.status === "won" ? "won" : isClosed ? "closed" : "active"
            }`}
          >
            {currentStageLabel}
          </span>
          {repliedCount > 0 && (
            <span className="zk-lead-replied-badge">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              {repliedCount === 1 ? "1 reply sent" : `${repliedCount} replies sent`}
            </span>
          )}
          {followUpInfo && (
            <span className={`zk-lead-followup-badge${followUpInfo.overdue ? " is-overdue" : ""}`}>
              {followUpInfo.overdue ? `Follow-up due (${followUpInfo.label})` : `Follow-up: ${followUpInfo.label}`}
            </span>
          )}
        </div>
      </div>

      {/* Full readable client message box */}
      {lead.message.trim() && (
        <div className="zk-lead-message">
          <div className="zk-lead-message__head">
            <span>Client Message</span>
            <div className="zk-lead-message__tools">
              <span className="zk-lead-message__meta">
                {lead.message.trim().split(/\s+/).length} words
              </span>
              <button type="button" className="zk-lead-copy-mini" onClick={copyMessage}>
                {copiedMsg ? "Copied ✓" : "Copy text"}
              </button>
            </div>
          </div>
          <div className="zk-lead-message__body">{lead.message.trim()}</div>
        </div>
      )}

      {/* Primary outreach, reply composer, pipeline & activity */}
      <div className="zk-lead-panel">
        <div className="zk-lead-bar__actions">
          {lead.email && (
            <button
              type="button"
              className="zk-lead-btn zk-lead-btn--primary"
              aria-expanded={composerOpen}
              aria-controls={composerId}
              onClick={openComposer}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 6h16v12H4z" />
                <path d="m4 7 8 6 8-6" />
              </svg>
              {composerOpen ? "Close Reply Box" : "Reply by Email"}
            </button>
          )}

          {mailtoHref && (
            <a className="zk-lead-btn" href={mailtoHref}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M7 17 17 7M9 7h8v8" />
              </svg>
              Email App
            </a>
          )}

          {phoneDigits.length >= 7 && (
            <>
              <a
                className="zk-lead-btn zk-lead-btn--wa"
                href={`https://wa.me/${phoneDigits}?text=${outreachGreeting}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5Z" />
                </svg>
                WhatsApp
              </a>
              <a className="zk-lead-btn" href={`sms:+${phoneDigits}?&body=${outreachGreeting}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                Text / SMS
              </a>
              <a className="zk-lead-btn" href={`tel:+${phoneDigits}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.8 19.8 0 0 1 3.08 5.18 2 2 0 0 1 5.06 3h3a2 2 0 0 1 2 1.72c.12.9.34 1.78.65 2.62a2 2 0 0 1-.45 2.11L9 10.7a16 16 0 0 0 4.3 4.3l1.25-1.26a2 2 0 0 1 2.11-.45c.84.31 1.72.53 2.62.65A2 2 0 0 1 22 16.92Z" />
                </svg>
                Call
              </a>
            </>
          )}

          {lead.email && (
            <button type="button" className="zk-lead-btn zk-lead-btn--quiet" onClick={copyEmail}>
              {copied ? "Email copied ✓" : "Copy Email"}
            </button>
          )}

          <button
            type="button"
            className="zk-lead-btn zk-lead-btn--quiet"
            onClick={() => window.print()}
            title="Print or Save this lead summary as PDF"
          >
            Print / PDF
          </button>

          {!isClosed ? (
            <button
              type="button"
              className="zk-lead-btn zk-lead-btn--danger"
              disabled={savingQuick}
              onClick={() => quickPatch({ status: "closed", followUp: null }, "Marked as Lost / Closed.")}
              title="Close or dismiss spam / non-fit enquiries in one click"
            >
              Close / Dismiss
            </button>
          ) : (
            <button
              type="button"
              className="zk-lead-btn zk-lead-btn--reopen"
              disabled={savingQuick}
              onClick={() => quickPatch({ status: "open" }, "Lead reopened (In conversation).")}
            >
              Reopen Lead
            </button>
          )}
        </div>

        {/* Inline direct email composer */}
        {composerOpen && (
          <div id={composerId} className="zk-reply-box" role="region" aria-label="Direct email reply composer">
            <div className="zk-reply-box__templates">
              <span className="zk-lead-group__label">Templates:</span>
              {templates.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  className="zk-mini-pill"
                  onClick={() => applyTemplate(t)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="zk-reply-box__field">
              <label htmlFor={subjectId}>Subject (sending to {lead.email})</label>
              <input
                id={subjectId}
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject line"
                maxLength={200}
              />
            </div>

            <div className="zk-reply-box__field">
              <label htmlFor={messageId}>Message</label>
              <textarea
                id={messageId}
                rows={7}
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Write your reply…"
                maxLength={8000}
              />
            </div>

            <div className="zk-reply-box__foot">
              <button
                type="button"
                className="zk-lead-btn zk-lead-btn--primary"
                onClick={sendDirectReply}
                disabled={sending}
              >
                {sending ? "Sending…" : "Send Email & Log to Activity"}
              </button>
              <span className="zk-reply-box__hint">
                Sends from info@zirkadigitalsolutions.com, sends a BCC copy to your inbox so client replies stay in one Gmail thread, and moves New → Contacted.
              </span>
            </div>
          </div>
        )}

        {/* Horizontal pipeline stepper & follow-up controls */}
        <div className="zk-lead-bar__workflow">
          <div className="zk-stepper" role="group" aria-label="Pipeline stage">
            {stages.map((s, idx) => {
              const active = lead.status === s.value;
              return (
                <button
                  key={s.value}
                  type="button"
                  disabled={savingQuick || active}
                  className={`zk-step-btn${active ? " is-active" : ""}${s.value === "won" ? " is-won" : ""}${s.value === "closed" ? " is-closed" : ""}`}
                  onClick={() => quickPatch({ status: s.value }, `Stage updated to ${s.label}.`)}
                >
                  <span className="zk-step-btn__num" aria-hidden="true">
                    {idx + 1}
                  </span>
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>

          <div className="zk-workflow-bottom">
            <div className="zk-lead-group">
              <span className="zk-lead-group__label">Follow-up:</span>
              <button type="button" disabled={savingQuick} className="zk-mini-pill" onClick={() => setFollowUpDays(1)}>
                Tomorrow
              </button>
              <button type="button" disabled={savingQuick} className="zk-mini-pill" onClick={() => setFollowUpDays(3)}>
                +3 days
              </button>
              <button type="button" disabled={savingQuick} className="zk-mini-pill" onClick={() => setFollowUpDays(7)}>
                +1 week
              </button>
              {lead.followUp && (
                <button type="button" disabled={savingQuick} className="zk-mini-pill" onClick={() => setFollowUpDays(null)}>
                  Clear
                </button>
              )}
            </div>

            <div className="zk-quick-note">
              <label htmlFor={noteId} className="zk-sr-only">
                Add quick internal note
              </label>
              <input
                id={noteId}
                type="text"
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    saveQuickNote();
                  }
                }}
                placeholder="Add a quick internal note (e.g. Left voicemail, Cold pitch)…"
                maxLength={600}
              />
              <button
                type="button"
                className="zk-lead-btn"
                disabled={savingQuick || !quickNote.trim()}
                onClick={saveQuickNote}
              >
                Add Note
              </button>
            </div>
          </div>
        </div>

        {/* Chronological Activity & Sent Replies timeline */}
        {activity.length > 0 && (
          <div className="zk-activity" aria-label="Activity and sent replies">
            <div className="zk-activity__head">
              <span>Activity &amp; Sent Replies</span>
              <span className="zk-activity__count">
                {activity.length} {activity.length === 1 ? "entry" : "entries"}
              </span>
            </div>
            <div className="zk-activity__list">
              {activity.map((entry, idx) => (
                <article
                  key={`${entry.meta ?? "entry"}-${idx}`}
                  className={`zk-activity-item zk-activity-item--${entry.kind}`}
                >
                  <div className="zk-activity-item__top">
                    <span className={`zk-activity-pill zk-activity-pill--${entry.kind}`}>
                      {entry.kind === "email" ? "Email sent" : "Internal note"}
                    </span>
                    {entry.meta && <span className="zk-activity-item__meta">{entry.meta}</span>}
                  </div>
                  {entry.subject && <div className="zk-activity-item__subject">{entry.subject}</div>}
                  <div className="zk-activity-item__body">{entry.body}</div>
                </article>
              ))}
            </div>
          </div>
        )}

        {notice && (
          <p className={`zk-lead-notice zk-lead-notice--${notice.tone}`} role="status" aria-live="polite">
            {notice.text}
          </p>
        )}
      </div>
    </section>
  );
}
