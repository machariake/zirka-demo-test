"use server";

import { getCms, getFeatures } from "@/lib/cms";
import { allow, clientIp } from "@/lib/rate-limit";
import { passesHumanCheck } from "@/lib/turnstile-server";
import { HUMAN_CHECK_FAILED } from "@/lib/turnstile";

export type ContactField = "name" | "email" | "phone" | "website" | "message";
export type ContactResult = {
  ok: boolean;
  /** One message per field, so the form can mark exactly what needs fixing. */
  fieldErrors?: Partial<Record<ContactField, string>>;
  error?: string;
};

const MAX: Record<string, number> = {
  name: 120,
  email: 200,
  phone: 40,
  company: 160,
  website: 300,
  goal: 120,
  budget: 60,
  message: 5000,
  utm: 150,
  path: 200,
};

const str = (form: FormData, key: string, max = MAX[key] ?? 200) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);

const normaliseWebsite = (raw: string): string | null => {
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
};

export async function submitEnquiry(formData: FormData): Promise<ContactResult> {
  // Honeypot: hidden from people, irresistible to bots. Pretend it worked so
  // the bot has no signal to adapt to.
  if (String(formData.get("hp_confirm") ?? "").trim() !== "") {
    return { ok: true };
  }

  // Enforced here as well as hidden on the page, so a direct call can't bypass it.
  if (!(await getFeatures()).contactFormEnabled) {
    return { ok: false, error: "The contact form is currently closed. Please reach us on WhatsApp." };
  }

  const name = str(formData, "name");
  const email = str(formData, "email");
  const phone = str(formData, "phone");
  const websiteRaw = str(formData, "website");
  const website = websiteRaw ? normaliseWebsite(websiteRaw) : null;
  const message = str(formData, "message");

  const fieldErrors: ContactResult["fieldErrors"] = {};
  if (!name) fieldErrors.name = "Please add your name.";
  if (!email) fieldErrors.email = "Please add your email address.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = "That email address doesn't look right.";
  if (phone && phone.replace(/\D/g, "").length < 7) {
    fieldErrors.phone = "That number looks too short. Include the area code, or leave it blank.";
  }
  if (websiteRaw && !website) {
    fieldErrors.website = "That doesn't look like a website address — for example, yourbusiness.com.";
  }
  if (!message) fieldErrors.message = "Please tell us a little about what you need.";

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors, error: "A few details need attention — see the highlighted fields." };
  }

  const ip = await clientIp();
  if (!(await passesHumanCheck(formData, ip))) return { ok: false, error: HUMAN_CHECK_FAILED };
  if (!allow(`enquiry:${ip}`, 5, 10 * 60 * 1000)) {
    return {
      ok: false,
      error: "You've sent several messages in a short time. Please wait a few minutes, or reach us on WhatsApp.",
    };
  }

  try {
    const payload = await getCms();
    await payload.create({
      collection: "submissions",
      data: {
        kind: "enquiry",
        name,
        email,
        phone,
        company: str(formData, "company"),
        website: website ?? "",
        goal: str(formData, "goal"),
        budget: str(formData, "budget"),
        message,
        status: "new",
        attribution: {
          utmSource: str(formData, "utm_source", MAX.utm),
          utmMedium: str(formData, "utm_medium", MAX.utm),
          utmCampaign: str(formData, "utm_campaign", MAX.utm),
          utmContent: str(formData, "utm_content", MAX.utm),
          utmTerm: str(formData, "utm_term", MAX.utm),
          landingPage: str(formData, "landing_page", MAX.path),
          referrer: str(formData, "referrer_host", MAX.utm),
        },
      },
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "Something went wrong sending that. Please try WhatsApp instead." };
  }
}
