"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { submitEnquiry, type ContactField } from "@/app/(frontend)/contact/actions";
import { budgetRanges as BUDGETS } from "@/lib/data";
import { AUDIT_GOALS } from "@/lib/audit";
import { trackEvent } from "@/lib/analytics";
import HumanCheck from "./HumanCheck";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
type Attribution = Record<(typeof UTM_KEYS)[number] | "landing_page" | "referrer_host", string>;
const EMPTY_ATTRIBUTION: Attribution = {
  utm_source: "",
  utm_medium: "",
  utm_campaign: "",
  utm_content: "",
  utm_term: "",
  landing_page: "",
  referrer_host: "",
};

/**
 * Contact & general enquiry form.
 * Uncontrolled inputs preserve typed content across validation errors; campaign
 * attribution is read once on mount and attached cleanly via hidden fields.
 */
export default function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<ContactField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [pending, startTransition] = useTransition();
  const [attempt, setAttempt] = useState(0);
  const [attribution, setAttribution] = useState<Attribution>(EMPTY_ATTRIBUTION);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let referrer = "";
    try {
      referrer = document.referrer ? new URL(document.referrer).hostname : "";
    } catch {
      // Ignore malformed referrer URLs.
    }
    const next = { ...EMPTY_ATTRIBUTION, landing_page: window.location.pathname, referrer_host: referrer };
    for (const key of UTM_KEYS) next[key] = params.get(key) ?? "";
    queueMicrotask(() => setAttribution(next));
  }, []);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    setFirstName(String(formData.get("name") ?? "").split(" ")[0]);
    setFormError(null);

    startTransition(async () => {
      const result = await submitEnquiry(formData);
      if (result.ok) {
        trackEvent("contact_form_submit", { goal: String(formData.get("goal") ?? "") });
        setSubmitted(true);
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error ?? "Something went wrong. Please try again.");
      setAttempt((n) => n + 1);
      const first = Object.keys(result.fieldErrors ?? {})[0];
      if (first) (form.elements.namedItem(first) as HTMLElement | null)?.focus();
    });
  }

  const clear = (field: ContactField) => () =>
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));

  const invalid = (field: ContactField) => ({
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `contact-${field}-error` : undefined,
    onInput: clear(field),
  });

  const errorText = (field: ContactField) =>
    errors[field] ? (
      <p className="field-error" id={`contact-${field}-error`}>
        {errors[field]}
      </p>
    ) : null;

  if (submitted) {
    return (
      <div className="success-note" role="status" aria-live="polite">
        <h3>Thanks, {firstName || "there"} &mdash; your enquiry is in.</h3>
        <p>
          A Zirka strategist will reply within one business day. Want to skip the back-and-forth
          and speak directly? Book a quick 15-minute strategy call now.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "16px" }}>
          <Link className="btn btn-gold" href="/book">
            Book a Strategy Call
          </Link>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setSubmitted(false);
              setErrors({});
              setFormError(null);
            }}
          >
            Send another enquiry
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="contact-form" onSubmit={handleSubmit} noValidate>
      <div className="hp-field" aria-hidden="true">
        <label htmlFor="contact-hp">Leave this empty</label>
        <input id="contact-hp" name="hp_confirm" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {Object.entries(attribution).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} readOnly />
      ))}

      <div className="form-row">
        <div className="field">
          <label htmlFor="name">
            Full name <span aria-hidden="true">*</span>
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            enterKeyHint="next"
            required
            {...invalid("name")}
          />
          {errorText("name")}
        </div>
        <div className="field">
          <label htmlFor="email">
            Email <span aria-hidden="true">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            required
            {...invalid("email")}
          />
          {errorText("email")}
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="phone">Phone or WhatsApp (optional)</label>
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            enterKeyHint="next"
            {...invalid("phone")}
          />
          {errorText("phone")}
        </div>
        <div className="field">
          <label htmlFor="company">Company (optional)</label>
          <input
            id="company"
            name="company"
            type="text"
            autoComplete="organization"
            enterKeyHint="next"
          />
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="contact-website">Website (optional)</label>
          <input
            id="contact-website"
            name="website"
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="yourbusiness.com"
            enterKeyHint="next"
            {...invalid("website")}
          />
          {errorText("website")}
        </div>
        <div className="field">
          <label htmlFor="contact-goal">What do you need help with?</label>
          <select id="contact-goal" name="goal" defaultValue="">
            <option value="">Choose a goal (optional)</option>
            {AUDIT_GOALS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="budget">Monthly budget</label>
        <select id="budget" name="budget" defaultValue={BUDGETS[0]}>
          {BUDGETS.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="message">
          What are you trying to solve? <span aria-hidden="true">*</span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={5}
          placeholder="Tell us about your goals, timeline, or current challenges…"
          required
          {...invalid("message")}
        />
        {errorText("message")}
      </div>

      <HumanCheck resetSignal={attempt} />

      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}

      <button
        type="submit"
        className="btn btn-gold"
        style={{ alignSelf: "flex-start" }}
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
