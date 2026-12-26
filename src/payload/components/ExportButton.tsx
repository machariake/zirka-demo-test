"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@payloadcms/ui";
import { OPEN_STAGES } from "../fields/lead";

type CollectionSlug = "submissions" | "quotes";

type Counts = {
  all: number;
  fresh: number;
  audits: number;
  open: number;
  due: number;
  won: number;
};

type Props = {
  href: string;
  label: string;
  collection?: CollectionSlug;
};

const openQuery = (col: CollectionSlug) =>
  OPEN_STAGES[col].map((s, i) => `where[status][in][${i}]=${s}`).join("&");

/**
 * Leads Pipeline & Quick-Filter Toolbar above the Enquiries and Quote Requests
 * tables: 1-click stage/type filters with live counts + CSV export for admins.
 */
export default function ExportButton({ href, label, collection }: Props) {
  const { user } = useAuth<{ role?: string }>();
  const isAdmin = user?.role === "superadmin" || user?.role === "admin";
  const col: CollectionSlug = collection ?? (href.includes("/quotes/") ? "quotes" : "submissions");

  const [counts, setCounts] = useState<Counts | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const dueIso = encodeURIComponent(endOfToday.toISOString());
    const openQs = openQuery(col);

    queueMicrotask(() => setSearch(window.location.search));

    const fetchCount = async (qs: string) => {
      try {
        const r = await fetch(`/api/${col}?limit=0&depth=0${qs ? `&${qs}` : ""}`, {
          credentials: "include",
        });
        if (!r.ok) return 0;
        const j = (await r.json()) as { totalDocs?: number };
        return j.totalDocs ?? 0;
      } catch {
        return 0;
      }
    };

    let active = true;
    Promise.all([
      fetchCount(""),
      fetchCount("where[status][equals]=new"),
      col === "submissions" ? fetchCount("where[kind][equals]=audit") : Promise.resolve(0),
      fetchCount(openQs),
      fetchCount(`${openQs}&where[followUp][less_than_equal]=${dueIso}`),
      fetchCount("where[status][equals]=won"),
    ]).then(([all, fresh, audits, open, due, won]) => {
      if (active) setCounts({ all, fresh, audits, open, due, won });
    });

    return () => {
      active = false;
    };
  }, [col]);

  const base = `/admin/collections/${col}`;
  const openQs = openQuery(col);
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const dueQs = `${openQs}&where[followUp][less_than_equal]=${encodeURIComponent(endOfToday.toISOString())}&sort=followUp`;

  const filters: { key: string; text: string; url: string; count?: number; tone?: "new" | "due" | "won"; active: boolean }[] = [
    {
      key: "all",
      text: "All",
      url: base,
      count: counts?.all,
      active: !search || !search.includes("where["),
    },
    {
      key: "new",
      text: "New",
      url: `${base}?where[status][equals]=new`,
      count: counts?.fresh,
      tone: counts && counts.fresh > 0 ? "new" : undefined,
      active: search.includes("where[status][equals]=new"),
    },
    ...(col === "submissions"
      ? [
          {
            key: "audits",
            text: "Free Audits",
            url: `${base}?where[kind][equals]=audit`,
            count: counts?.audits,
            active: search.includes("where[kind][equals]=audit"),
          },
        ]
      : []),
    {
      key: "open",
      text: "Open Pipeline",
      url: `${base}?${openQs}`,
      count: counts?.open,
      active: search.includes("where[status][in]") && !search.includes("where[followUp]"),
    },
    {
      key: "due",
      text: "Follow-up Due",
      url: `${base}?${dueQs}`,
      count: counts?.due,
      tone: counts && counts.due > 0 ? "due" : undefined,
      active: search.includes("where[followUp]"),
    },
    {
      key: "won",
      text: "Won",
      url: `${base}?where[status][equals]=won`,
      count: counts?.won,
      tone: counts && counts.won > 0 ? "won" : undefined,
      active: search.includes("where[status][equals]=won"),
    },
  ];

  return (
    <div className="zk-pipeline-bar" role="region" aria-label="Lead pipeline quick filters and export">
      <nav className="zk-pipeline-filters" aria-label="Filter leads by stage">
        {filters.map((f) => (
          <a
            key={f.key}
            href={f.url}
            className={`zk-filter-pill${f.active ? " is-active" : ""}${f.tone ? ` zk-filter-pill--${f.tone}` : ""}`}
            aria-current={f.active ? "page" : undefined}
          >
            <span>{f.text}</span>
            {typeof f.count === "number" && <span className="zk-filter-pill__num">{f.count}</span>}
          </a>
        ))}
      </nav>

      {isAdmin && (
        <div className="zk-pipeline-export">
          <a
            className="zk-export__btn"
            href={href}
            download
            title="Styled multi-sheet Excel workbook (.xlsx) with Executive Summary, formulas, and filters"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {label}
          </a>
          <a
            className="zk-export__csv"
            href={`${href}?format=csv`}
            download
            title="Plain CSV file"
          >
            CSV
          </a>
        </div>
      )}
    </div>
  );
}
