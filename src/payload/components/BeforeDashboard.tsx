import type React from "react";
import Link from "next/link";
import { getPayload, type Where } from "payload";
import config from "../../payload.config";
import Greeting from "./Greeting";
import TrafficChart from "./TrafficChart";
import TopPages from "./TopPages";
import RefreshSiteButton from "./RefreshSiteButton";
import { sql } from "@payloadcms/db-postgres";
import { OPEN_STAGES } from "../fields/lead";
import { dbKind } from "../db";
import { SITE_THEMES, isSiteTheme } from "../../lib/site-themes";
import { getSeasonalCampaign } from "../../lib/seasonal";

type Props = {
  user?: {
    id?: string | number;
    name?: string | null;
    email?: string | null;
    role?: string | null;
  } | null;
};

const ROLE_LABEL: Record<string, string> = {
  superadmin: "Super Admin",
  admin: "Admin",
  worker: "Worker",
};

const STAGE_LABEL: Record<string, { label: string; tone: "new" | "active" | "won" | "muted" }> = {
  new: { label: "New", tone: "new" },
  contacted: { label: "Contacted", tone: "active" },
  open: { label: "In conversation", tone: "active" },
  proposal: { label: "Proposal sent", tone: "active" },
  quoted: { label: "Quote sent", tone: "active" },
  confirmed: { label: "Confirmed", tone: "active" },
  won: { label: "Won", tone: "won" },
  completed: { label: "Completed", tone: "won" },
  closed: { label: "Closed", tone: "muted" },
  cancelled: { label: "Cancelled", tone: "muted" },
};

const DAYS = 30;
const US_TZ = "America/New_York";

const ICON = (paths: React.ReactNode, size = 18) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {paths}
  </svg>
);

type Shortcut = { href: string; label: string; icon: React.ReactNode; external?: boolean; adminOnly?: boolean; superOnly?: boolean };
const SHORTCUTS: Shortcut[] = [
  {
    href: "/admin/collections/projects/create",
    label: "Add portfolio project",
    icon: ICON(<><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>),
  },
  {
    href: "/admin/collections/posts/create",
    label: "Write a blog post",
    icon: ICON(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>),
  },
  {
    href: "/admin/collections/engagements",
    label: "Update pricing & plans",
    icon: ICON(<><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>),
  },
  {
    href: "/admin/globals/site-settings",
    label: "Edit homepage & contact",
    icon: ICON(<><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></>),
  },
  {
    href: "/admin/globals/features",
    label: "Themes, holidays & email",
    superOnly: true,
    icon: ICON(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>),
  },
  {
    href: "/api/submissions/export",
    label: "Export enquiries (Excel)",
    adminOnly: true,
    icon: ICON(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></>),
  },
];

type RecentActivityItem = {
  key: string;
  kindLabel: string;
  kindTone: "enquiry" | "audit" | "quote" | "booking";
  name: string;
  meta: string;
  email: string | null;
  stage: string;
  createdAt: string;
  href: string;
};

function formatShortDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const diffMs = Date.now() - dt.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin >= 0 && diffMin < 60) return diffMin <= 1 ? "Just now" : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr >= 0 && diffHr < 24) return `${diffHr}h ago`;
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: US_TZ });
}

export default async function BeforeDashboard({ user }: Props) {
  const payload = await getPayload({ config });

  const countOf = async (collection: string, where?: Where) => {
    try {
      const { totalDocs } = await payload.find({
        collection: collection as never,
        limit: 0,
        depth: 0,
        ...(where ? { where } : {}),
      });
      return totalDocs;
    } catch {
      return 0;
    }
  };

  const role = user?.role ? ROLE_LABEL[user.role] ?? user.role : null;
  const isSuperAdmin = user?.role === "superadmin";
  const isAdmin = user?.role === "admin" || isSuperAdmin;

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (DAYS - 1));

  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const openLead = (collection: keyof typeof OPEN_STAGES): Where => ({ status: { in: OPEN_STAGES[collection] } });
  const dueLead = (collection: keyof typeof OPEN_STAGES): Where => ({
    and: [openLead(collection), { followUp: { less_than_equal: endOfToday.toISOString() } }],
  });

  const wonThisMonth = async () => {
    let count = 0;
    let value = 0;
    await Promise.all(
      (["submissions", "quotes"] as const).map(async (collection) => {
        try {
          const { docs } = await payload.find({
            collection,
            limit: 500,
            depth: 0,
            select: { dealValue: true },
            where: { and: [{ status: { equals: "won" } }, { wonAt: { greater_than_equal: monthStart.toISOString() } }] },
          });
          count += docs.length;
          value += docs.reduce((sum, d) => sum + (Number((d as { dealValue?: number | null }).dealValue) || 0), 0);
        } catch {
          // Leave the tile at what could be counted.
        }
      })
    );
    return { count, value };
  };

  const recentActivity = async (): Promise<RecentActivityItem[]> => {
    const items: RecentActivityItem[] = [];
    const [subsRes, quotesRes, bookingsRes] = await Promise.all([
      payload
        .find({ collection: "submissions", sort: "-createdAt", limit: 4, depth: 0 })
        .catch(() => ({ docs: [] })),
      payload
        .find({ collection: "quotes", sort: "-createdAt", limit: 4, depth: 0 })
        .catch(() => ({ docs: [] })),
      payload
        .find({ collection: "bookings", sort: "-createdAt", limit: 4, depth: 0 })
        .catch(() => ({ docs: [] })),
    ]);

    for (const d of subsRes.docs as Record<string, unknown>[]) {
      const isAudit = d.kind === "audit";
      const parts = [d.company, d.budget, d.goal].map((x) => String(x || "").trim()).filter(Boolean);
      items.push({
        key: `sub-${d.id}`,
        kindLabel: isAudit ? "Free Audit" : "Enquiry",
        kindTone: isAudit ? "audit" : "enquiry",
        name: String(d.name || "Unnamed lead"),
        meta: parts.slice(0, 2).join(" · ") || String(d.email || ""),
        email: d.email ? String(d.email) : null,
        stage: String(d.status || "new"),
        createdAt: String(d.createdAt || ""),
        href: `/admin/collections/submissions/${d.id}`,
      });
    }

    for (const d of quotesRes.docs as Record<string, unknown>[]) {
      const parts = [d.company, d.plan, d.budget].map((x) => String(x || "").trim()).filter(Boolean);
      items.push({
        key: `quote-${d.id}`,
        kindLabel: "Quote",
        kindTone: "quote",
        name: String(d.name || "Unnamed lead"),
        meta: parts.slice(0, 2).join(" · ") || String(d.email || ""),
        email: d.email ? String(d.email) : null,
        stage: String(d.status || "new"),
        createdAt: String(d.createdAt || ""),
        href: `/admin/collections/quotes/${d.id}`,
      });
    }

    for (const d of bookingsRes.docs as Record<string, unknown>[]) {
      const parts = [d.company, d.service, d.date].map((x) => String(x || "").trim()).filter(Boolean);
      items.push({
        key: `booking-${d.id}`,
        kindLabel: "Call",
        kindTone: "booking",
        name: String(d.name || "Booked call"),
        meta: parts.slice(0, 2).join(" · ") || String(d.email || ""),
        email: d.email ? String(d.email) : null,
        stage: String(d.status || "confirmed"),
        createdAt: String(d.createdAt || ""),
        href: `/admin/collections/bookings/${d.id}`,
      });
    }

    return items
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);
  };

  const pageViewStats = async () => {
    const perDay = new Map<string, number>();
    for (let i = 0; i < DAYS; i++) {
      const d = new Date(since);
      d.setUTCDate(since.getUTCDate() + i);
      perDay.set(d.toISOString().slice(0, 10), 0);
    }
    let perPath: { path: string; views: number }[] = [];

    if (dbKind === "postgres") {
      const drizzle = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle;
      const [byDay, byPath] = await Promise.all([
        drizzle.execute(
          sql`select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day, count(*)::int as views
              from page_views where created_at >= ${since.toISOString()} group by 1`
        ),
        drizzle.execute(
          sql`select path, count(*)::int as views from page_views
              where created_at >= ${since.toISOString()} group by path order by views desc limit 5`
        ),
      ]);
      for (const r of byDay.rows) if (perDay.has(String(r.day))) perDay.set(String(r.day), Number(r.views));
      perPath = byPath.rows.map((r) => ({ path: String(r.path), views: Number(r.views) }));
    } else {
      const { docs } = await payload.find({
        collection: "page-views",
        limit: 20000,
        depth: 0,
        where: { createdAt: { greater_than_equal: since.toISOString() } },
      });
      const paths = new Map<string, number>();
      for (const v of docs as { path: string; createdAt: string }[]) {
        const key = v.createdAt.slice(0, 10);
        if (perDay.has(key)) perDay.set(key, (perDay.get(key) ?? 0) + 1);
        paths.set(v.path, (paths.get(v.path) ?? 0) + 1);
      }
      perPath = [...paths.entries()]
        .map(([path, views]) => ({ path, views }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 5);
    }

    const days = [...perDay.entries()].map(([date, views]) => ({
      date,
      label: new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      views,
    }));
    return { days, topPages: perPath, views: days.reduce((sum, d) => sum + d.views, 0) };
  };

  type FeaturesSummary = {
    maintenanceMode?: boolean | null;
    siteTheme?: string | null;
    autoHolidayTheme?: boolean | null;
    smtpHost?: string | null;
    smtpUser?: string | null;
    smtpPass?: string | null;
    alertsEnabled?: boolean | null;
  };

  const [
    newEnquiries,
    newQuotes,
    confirmedBookings,
    openEnquiries,
    openQuotes,
    dueEnquiries,
    dueQuotes,
    won,
    stats,
    features,
    enquiriesThisMonth,
    quotesThisMonth,
    recentLeads,
    servicesCount,
    caseStudiesCount,
    engagementsCount,
    pricingCount,
    projectsCount,
    postsCount,
    faqsCount,
    teamCount,
    mediaCount,
    usersCount,
  ] = await Promise.all([
    countOf("submissions", { status: { equals: "new" } }),
    countOf("quotes", { status: { equals: "new" } }),
    countOf("bookings", { status: { equals: "confirmed" } }),
    countOf("submissions", openLead("submissions")),
    countOf("quotes", openLead("quotes")),
    countOf("submissions", dueLead("submissions")),
    countOf("quotes", dueLead("quotes")),
    wonThisMonth(),
    isAdmin ? pageViewStats().catch(() => null) : Promise.resolve(null),
    payload.findGlobal({ slug: "features", depth: 0 }).catch(() => ({})) as Promise<FeaturesSummary>,
    countOf("submissions", { createdAt: { greater_than_equal: monthStart.toISOString() } }),
    countOf("quotes", { createdAt: { greater_than_equal: monthStart.toISOString() } }),
    recentActivity(),
    countOf("services"),
    countOf("case-studies"),
    countOf("engagements"),
    countOf("project-pricing"),
    countOf("projects"),
    countOf("posts"),
    countOf("faqs"),
    countOf("team-members"),
    countOf("media"),
    isAdmin ? countOf("users") : Promise.resolve(0),
  ]);

  const openLeads = openEnquiries + openQuotes;
  const leadsThisMonth = enquiriesThisMonth + quotesThisMonth;
  const openStageQuery = (collection: keyof typeof OPEN_STAGES) =>
    OPEN_STAGES[collection].map((stage, i) => `where[status][in][${i}]=${stage}`).join("&");
  const followUpsDue = dueEnquiries + dueQuotes;
  const dueFilter = `where[followUp][less_than_equal]=${encodeURIComponent(endOfToday.toISOString())}`;

  const days = stats?.days ?? [];
  const topPages = stats?.topPages ?? [];
  const total30dViews = stats?.views ?? 0;

  const maintenanceOn = features.maintenanceMode === true;
  const smtpReady = Boolean((features.smtpHost && features.smtpUser && features.smtpPass) || process.env.SMTP_HOST);
  const baseThemeId = isSiteTheme(features.siteTheme) ? features.siteTheme : "emerald";
  const baseThemeName = SITE_THEMES.find((t) => t.id === baseThemeId)?.name ?? "Emerald & Copper";
  const autoHoliday = features.autoHolidayTheme !== false;
  const activeHoliday = autoHoliday ? getSeasonalCampaign() : null;
  const themeStatusLabel = activeHoliday
    ? `${activeHoliday.badge} (Auto)`
    : baseThemeName;

  const displayName = user?.name?.split(" ")[0] || user?.email?.split("@")[0] || "there";
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: US_TZ,
  });

  const todo = [
    followUpsDue > 0 && {
      key: "followup",
      tone: "urgent",
      count: followUpsDue,
      title: plural(followUpsDue, "follow-up due", "follow-ups due"),
      detail: "Leads you planned to get back to by today",
      href:
        dueEnquiries > 0
          ? `/admin/collections/submissions?${dueFilter}&${openStageQuery("submissions")}&sort=followUp`
          : `/admin/collections/quotes?${dueFilter}&${openStageQuery("quotes")}&sort=followUp`,
    },
    newEnquiries > 0 && {
      key: "enquiries",
      tone: "new",
      count: newEnquiries,
      title: plural(newEnquiries, "new enquiry", "new enquiries"),
      detail: "Messages and free audit requests waiting for a reply",
      href: "/admin/collections/submissions?where[status][equals]=new",
    },
    newQuotes > 0 && {
      key: "quotes",
      tone: "new",
      count: newQuotes,
      title: plural(newQuotes, "new quote request", "new quote requests"),
      detail: "People waiting for a price",
      href: "/admin/collections/quotes?where[status][equals]=new",
    },
    confirmedBookings > 0 && {
      key: "calls",
      tone: "calm",
      count: confirmedBookings,
      title: plural(confirmedBookings, "upcoming call", "upcoming calls"),
      detail: "Booked through the website",
      href: "/admin/collections/bookings?where[status][equals]=confirmed",
    },
  ].filter(Boolean) as { key: string; tone: string; count: number; title: string; detail: string; href: string }[];

  const shortcuts = SHORTCUTS.filter((s) => (!s.adminOnly || isAdmin) && (!s.superOnly || isSuperAdmin));

  const contentCards = [
    { label: "Services", count: servicesCount, href: "/admin/collections/services", group: "Website" },
    { label: "Case Studies", count: caseStudiesCount, href: "/admin/collections/case-studies", group: "Website" },
    { label: "Monthly Plans", count: engagementsCount, href: "/admin/collections/engagements", group: "Pricing" },
    { label: "Website Packages", count: pricingCount, href: "/admin/collections/project-pricing", group: "Pricing" },
    { label: "Projects", count: projectsCount, href: "/admin/collections/projects", group: "Portfolio" },
    { label: "Blog Posts", count: postsCount, href: "/admin/collections/posts", group: "Editorial" },
    { label: "FAQs", count: faqsCount, href: "/admin/collections/faqs", group: "Website" },
    { label: "Team Members", count: teamCount, href: "/admin/collections/team-members", group: "About" },
    { label: "Media Library", count: mediaCount, href: "/admin/collections/media", group: "Uploads" },
    ...(isAdmin ? [{ label: "Team & Users", count: usersCount, href: "/admin/collections/users", group: "Access" }] : []),
  ];

  return (
    <div className="zk-dash">
      {maintenanceOn && (
        <div className="zk-maintenance" role="status">
          <div>
            <strong>Maintenance mode is on.</strong> Visitors see the maintenance notice, not the
            website.
          </div>
          <div className="zk-maintenance__actions">
            <a className="zk-maintenance__btn" href="/maintenance/bypass" target="_blank" rel="noopener">
              Preview the site
            </a>
            {isSuperAdmin && (
              <Link className="zk-maintenance__btn zk-maintenance__btn--quiet" href="/admin/globals/features">
                Turn it off
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Branded executive hero header */}
      <header className="zk-hero">
        <div className="zk-hero__main">
          <div className="zk-hero__eyebrow">
            <span>Zirka Admin</span>
            {role && <span className="zk-hero__role">{role}</span>}
          </div>
          <h1 className="zk-hero__title">
            <Greeting name={displayName} />
          </h1>
          <p className="zk-hero__date">{todayLabel} · Atlanta, GA (ET)</p>

          <div className="zk-status-pills">
            <span className={`zk-pill ${maintenanceOn ? "zk-pill--warn" : "zk-pill--ok"}`}>
              <span className="zk-pill__dot" aria-hidden="true" />
              {maintenanceOn ? "Maintenance mode" : "Website live"}
            </span>
            {isSuperAdmin ? (
              <Link className="zk-pill zk-pill--link" href="/admin/globals/features">
                Theme: {themeStatusLabel}
              </Link>
            ) : (
              <span className="zk-pill">Theme: {themeStatusLabel}</span>
            )}
            {isSuperAdmin && (
              <Link
                className={`zk-pill zk-pill--link ${smtpReady ? "zk-pill--ok" : "zk-pill--warn"}`}
                href="/admin/globals/features"
              >
                {smtpReady ? "Email configured" : "Set up email alerts"}
              </Link>
            )}
          </div>
        </div>

        <div className="zk-hero__actions">
          <a className="zk-hero__btn zk-hero__btn--primary" href="/" target="_blank" rel="noopener noreferrer">
            Open live site ↗
          </a>
          {isAdmin && <RefreshSiteButton />}
        </div>
      </header>

      {/* At a glance KPI row */}
      <section aria-labelledby="zk-glance-title">
        <h2 id="zk-glance-title" className="zk-section-title">
          At a glance
        </h2>
        <div className="zk-tiles">
          <Link
            className="zk-tile"
            href={`/admin/collections/submissions?where[createdAt][greater_than_equal]=${encodeURIComponent(monthStart.toISOString())}`}
          >
            <div className="zk-tile__top">
              <span className="zk-tile__label">Leads this month</span>
              <span className="zk-tile__icon">
                {ICON(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>, 16)}
              </span>
            </div>
            <span className="zk-tile__num">{leadsThisMonth}</span>
            <span className="zk-tile__hint">
              {plural(enquiriesThisMonth, "enquiry", "enquiries")} · {plural(quotesThisMonth, "quote", "quotes")}
            </span>
          </Link>

          <Link className="zk-tile" href={`/admin/collections/submissions?${openStageQuery("submissions")}`}>
            <div className="zk-tile__top">
              <span className="zk-tile__label">Open pipeline</span>
              <span className="zk-tile__icon">
                {ICON(<><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></>, 16)}
              </span>
            </div>
            <span className="zk-tile__num">{openLeads}</span>
            <span className="zk-tile__hint">
              {followUpsDue > 0
                ? `${plural(followUpsDue, "follow-up", "follow-ups")} due today`
                : `${plural(openEnquiries, "enquiry", "enquiries")} · ${plural(openQuotes, "quote", "quotes")}`}
            </span>
          </Link>

          <Link className="zk-tile" href="/admin/collections/bookings">
            <div className="zk-tile__top">
              <span className="zk-tile__label">Upcoming calls</span>
              <span className="zk-tile__icon">
                {ICON(<><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>, 16)}
              </span>
            </div>
            <span className="zk-tile__num">{confirmedBookings}</span>
            <span className="zk-tile__hint">Booked on the website</span>
          </Link>

          <div className="zk-tile zk-tile--static">
            <div className="zk-tile__top">
              <span className="zk-tile__label">Won this month</span>
              <span className="zk-tile__icon">
                {ICON(<><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>, 16)}
              </span>
            </div>
            <span className="zk-tile__num">{won.count}</span>
            <span className="zk-tile__hint">
              {won.value > 0 ? `$${won.value.toLocaleString("en-US")} closed` : "Mark a lead Won to track revenue"}
            </span>
          </div>
        </div>
      </section>

      {/* Two-column workspace: Needs attention + Recent leads feed */}
      <div className="zk-split">
        <section className="zk-panel" aria-labelledby="zk-todo-title">
          <div className="zk-section-head">
            <h2 id="zk-todo-title" className="zk-section-title">
              Needs your attention
            </h2>
            {todo.length > 0 && <span className="zk-count-pill">{todo.reduce((s, t) => s + t.count, 0)}</span>}
          </div>
          {todo.length > 0 ? (
            <ul className="zk-todo">
              {todo.map((t) => (
                <li key={t.key}>
                  <Link className={`zk-todo__item zk-todo__item--${t.tone}`} href={t.href}>
                    <span className="zk-todo__count">{t.count}</span>
                    <span className="zk-todo__text">
                      <strong>{t.title}</strong>
                      <span>{t.detail}</span>
                    </span>
                    <span className="zk-todo__go" aria-hidden="true">
                      Open →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="zk-clear">
              <span aria-hidden="true">✓</span> You&rsquo;re all caught up. New enquiries, quote requests and
              booked calls will appear here.
            </p>
          )}
        </section>

        <section className="zk-panel" aria-labelledby="zk-recent-title">
          <div className="zk-section-head">
            <h2 id="zk-recent-title" className="zk-section-title">
              Recent leads &amp; calls
            </h2>
            <Link className="zk-section-link" href="/admin/collections/submissions">
              View all →
            </Link>
          </div>
          {recentLeads.length > 0 ? (
            <ul className="zk-recent">
              {recentLeads.map((item) => {
                const st = STAGE_LABEL[item.stage] ?? { label: item.stage, tone: "muted" as const };
                return (
                  <li key={item.key} className="zk-recent__row">
                    <Link className="zk-recent__main" href={item.href}>
                      <div className="zk-recent__top">
                        <span className={`zk-kind zk-kind--${item.kindTone}`}>{item.kindLabel}</span>
                        <strong className="zk-recent__name">{item.name}</strong>
                        <span className={`zk-stage zk-stage--${st.tone}`}>{st.label}</span>
                      </div>
                      <div className="zk-recent__meta">
                        <span>{item.meta || "No extra details"}</span>
                        <span className="zk-recent__time">{formatShortDate(item.createdAt)}</span>
                      </div>
                    </Link>
                    {item.email && (
                      <a
                        className="zk-recent__reply"
                        href={`mailto:${item.email}`}
                        title={`Email ${item.name}`}
                        aria-label={`Email ${item.name}`}
                      >
                        {ICON(<><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></>, 15)}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="zk-clear">
              No enquiries, quotes or calls yet. Incoming website leads will show up here automatically.
            </p>
          )}
        </section>
      </div>

      {/* Quick actions */}
      <section aria-labelledby="zk-shortcuts-title">
        <h2 id="zk-shortcuts-title" className="zk-section-title">
          Quick actions
        </h2>
        <ul className="zk-shortcuts">
          {shortcuts.map((a) => {
            const content = (
              <>
                <span className="zk-shortcut__icon" aria-hidden="true">
                  {a.icon}
                </span>
                {a.label}
              </>
            );
            return (
              <li key={a.href}>
                {a.external || a.href.startsWith("/api/") ? (
                  <a className="zk-shortcut" href={a.href} {...(a.external ? { target: "_blank", rel: "noopener" } : {})}>
                    {content}
                  </a>
                ) : (
                  <Link className="zk-shortcut" href={a.href}>
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Website content & pricing overview */}
      <section aria-labelledby="zk-content-title">
        <div className="zk-section-head">
          <h2 id="zk-content-title" className="zk-section-title">
            Website content &amp; pricing
          </h2>
          <Link className="zk-section-link" href="/admin/globals/site-settings">
            Site settings →
          </Link>
        </div>
        <div className="zk-content-grid">
          {contentCards.map((c) => (
            <Link key={c.href} className="zk-content-card" href={c.href}>
              <span className="zk-content-card__group">{c.group}</span>
              <span className="zk-content-card__row">
                <strong>{c.label}</strong>
                <span className="zk-content-card__count">{c.count}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {isAdmin && days.length > 0 && (
        <section aria-labelledby="zk-traffic-title">
          <h2 id="zk-traffic-title" className="zk-section-title">
            Website visits
          </h2>
          <div className="zk-charts">
            <TrafficChart days={days} />
            <TopPages rows={topPages} totalViews={total30dViews} />
          </div>
        </section>
      )}
    </div>
  );
}
