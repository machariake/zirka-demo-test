"use client";

import { useId, useState } from "react";
import { useAllFormFields, useDocumentInfo } from "@payloadcms/ui";
import { LEAD_STAGES } from "../fields/lead";

type StatusNotice = { tone: "ok" | "error" | "info"; text: string } | null;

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

/**
 * Top action workspace inside every Enquiry and Quote Request document:
 * 1-click outreach (Email app, WhatsApp, Call, Website, Copy), instant stage &
 * follow-up controls, and a built-in direct email reply composer with templates.
 */
export default function LeadActionBar() {
  const { id, collectionSlug } = useDocumentInfo();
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
    status: String(fields?.status?.value ?? "new"),
    followUp: String(fields?.followUp?.value ?? ""),
  };

  const [composerOpen, setComposerOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [savingQuick, setSavingQuick] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<StatusNotice>(null);

  const composerId = useId();
  const subjectId = useId();
  const messageId = useId();

  if (!id) return null;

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
      if (next && !subject && !message) {
        const pick = isAudit ? templates[1] : templates[0];
        setSubject(pick.subject);
        setMessage(pick.body);
      }
      return next;
    });
  };

  const applyTemplate = (t: (typeof templates)[number]) => {
    setSubject(t.subject);
    setMessage(t.body);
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

  const sendDirectReply = async () => {
    if (sending) return;
    setSending(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/${col}/${id}/reply`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: string;
        notes?: string;
        message?: string;
      };
      if (!res.ok) {
        setNotice({ tone: "error", text: data.message ?? `Could not send email (${res.status}).` });
        return;
      }
      if (data.status) dispatch({ type: "UPDATE", path: "status", value: data.status });
      if (typeof data.notes === "string") dispatch({ type: "UPDATE", path: "notes", value: data.notes });
      setNotice({ tone: "ok", text: data.message ?? "Email sent and logged to Notes." });
      setComposerOpen(false);
      setMessage("");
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

  return (
    <section className="zk-lead-bar" aria-label="Lead outreach and quick status actions">
      <div className="zk-lead-bar__top">
        <div className="zk-lead-bar__who">
          <span className={`zk-kind zk-kind--${col === "quotes" ? "quote" : isAudit ? "audit" : "enquiry"}`}>
            {col === "quotes" ? "Quote Request" : isAudit ? "Free Audit" : "Enquiry"}
          </span>
          <strong className="zk-lead-bar__name">{lead.name || "Lead"}</strong>
          {lead.company && <span className="zk-lead-bar__company">· {lead.company}</span>}
          {lead.budget && <span className="zk-lead-chip">{lead.budget}</span>}
          {lead.goal && <span className="zk-lead-chip">{lead.goal}</span>}
          {lead.plan && <span className="zk-lead-chip">{lead.plan}</span>}
        </div>
        <span className={`zk-stage zk-stage--${lead.status === "new" ? "new" : lead.status === "won" ? "won" : lead.status === "closed" ? "muted" : "active"}`}>
          Stage: {currentStageLabel}
        </span>
      </div>

      {/* 1-click outreach actions */}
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
              Call {lead.phone}
            </a>
          </>
        )}

        {websiteHref && (
          <a className="zk-lead-btn" href={websiteHref} target="_blank" rel="noopener noreferrer">
            Visit Website ↗
          </a>
        )}

        {lead.email && (
          <button type="button" className="zk-lead-btn zk-lead-btn--quiet" onClick={copyEmail}>
            {copied ? "Email copied ✓" : "Copy Email"}
          </button>
        )}
      </div>

      {/* 1-click stage & follow-up controls */}
      <div className="zk-lead-bar__workflow">
        <div className="zk-lead-group">
          <span className="zk-lead-group__label">Stage:</span>
          {stages.map((s) => {
            const active = lead.status === s.value;
            return (
              <button
                key={s.value}
                type="button"
                disabled={savingQuick || active}
                className={`zk-mini-pill${active ? " is-active" : ""}`}
                onClick={() => quickPatch({ status: s.value }, `Stage updated to ${s.label}.`)}
              >
                {s.label}
              </button>
            );
          })}
        </div>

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
      </div>

      {/* Inline direct email composer (div, never nested <form> inside Payload's edit form) */}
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
              value={message}
              onChange={(e) => setMessage(e.target.value)}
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
              Sends from your configured Zirka mail server, logs to Notes, and advances New → Contacted.
            </span>
          </div>
        </div>
      )}

      {notice && (
        <p className={`zk-lead-notice zk-lead-notice--${notice.tone}`} role="status" aria-live="polite">
          {notice.text}
        </p>
      )}
    </section>
  );
}
