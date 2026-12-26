"use client";

import { useId, useState } from "react";
import { useAllFormFields, useAuth, useDocumentInfo } from "@payloadcms/ui";
import { LEAD_STAGES } from "../fields/lead";

type StatusNotice = { tone: "ok" | "error" | "info"; text: string } | null;

const US_TZ = "America/New_York";

const cleanDigits = (raw: string) => raw.replace(/\D/g, "");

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

/**
 * Executive Lead Workspace at the top of every Enquiry and Quote Request detail page:
 * - Dark-emerald branded profile header with avatar, received timestamp, stage & contact chips
 * - Full readable client message box right above the fold
 * - 1-click outreach actions (Direct Email, Email App, WhatsApp, Call, Website, Copy, Print, Archive)
 * - Horizontal pipeline stepper + follow-up presets + instant timestamped Quick Note composer
 * - Built-in direct email reply composer with editable templates
 */
export default function LeadActionBar() {
  const { id, collectionSlug, data, initialData } = useDocumentInfo();
  const { user } = useAuth<{ name?: string | null; email?: string | null }>();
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
    dealValue: fields?.dealValue?.value != null && fields?.dealValue?.value !== "" ? Number(fields.dealValue.value) : null,
  };

  const [composerOpen, setComposerOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [quickNote, setQuickNote] = useState("");
  const [sending, setSending] = useState(false);
  const [savingQuick, setSavingQuick] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<StatusNotice>(null);

  const composerId = useId();
  const subjectId = useId();
  const messageId = useId();
  const noteId = useId();

  if (!id) return null;

  const createdAt = (data as Record<string, unknown> | undefined)?.createdAt ?? (initialData as Record<string, unknown> | undefined)?.createdAt;
  const receivedLabel = formatReceived(createdAt);
  const followUpInfo = formatFollowUp(lead.followUp);

  const firstName = lead.name.trim().split(/\s+/)[0] || "there";
  const isAudit = col === "submissions" && lead.kind === "audit";
  const stages = col === "quotes" ? LEAD_STAGES.quote : LEAD_STAGES.enquiry;
  const currentStageLabel = stages.find((s) => s.value === lead.status)?.label ?? lead.status;
  const phoneDigits = cleanDigits(lead.phone);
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
    await quickPatch({ notes: nextNotes }, "Note added and saved.");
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
      setNotice({ tone: "ok", text: resData.message ?? "Email sent and logged to Notes." });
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

  const waText = encodeURIComponent(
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
            <span className="zk-lead-message__meta">
              {lead.message.trim().split(/\s+/).length} words
            </span>
          </div>
          <div className="zk-lead-message__body">{lead.message.trim()}</div>
        </div>
      )}

      {/* Primary outreach & utility bar */}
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
              {composerOpen ? "Close Reply Box" : "Reply by Email"}
            </button>
          )}

          {mailtoHref && (
            <a className="zk-lead-btn" href={mailtoHref}>
              Open Email App
            </a>
          )}

          {phoneDigits.length >= 7 && (
            <>
              <a
                className="zk-lead-btn zk-lead-btn--wa"
                href={`https://wa.me/${phoneDigits}?text=${waText}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp
              </a>
              <a className="zk-lead-btn" href={`tel:+${phoneDigits}`}>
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

          {!isClosed && (
            <button
              type="button"
              className="zk-lead-btn zk-lead-btn--danger"
              disabled={savingQuick}
              onClick={() => quickPatch({ status: "closed", followUp: null }, "Marked as Lost / Closed.")}
              title="Close or dismiss spam / non-fit enquiries in one click"
            >
              Close / Dismiss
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
                {sending ? "Sending…" : "Send Email & Log to Notes"}
              </button>
              <span className="zk-reply-box__hint">
                Sends via your configured Zirka mail server, logs to Notes, and moves New → Contacted.
              </span>
            </div>
          </div>
        )}

        {/* Horizontal pipeline stepper */}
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
                  <span className="zk-step-btn__num" aria-hidden="true">{idx + 1}</span>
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
                placeholder="Add a quick internal note (e.g. Left voicemail, Domain spam pitch)…"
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

        {notice && (
          <p className={`zk-lead-notice zk-lead-notice--${notice.tone}`} role="status" aria-live="polite">
            {notice.text}
          </p>
        )}
      </div>
    </section>
  );
}
