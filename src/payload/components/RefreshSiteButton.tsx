"use client";

import { useState } from "react";

export default function RefreshSiteButton() {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

  const handleRefresh = async () => {
    if (state === "busy") return;
    setState("busy");
    try {
      const res = await fetch("/api/revalidate-site", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed");
      setState("done");
      window.setTimeout(() => setState("idle"), 3500);
    } catch {
      setState("error");
      window.setTimeout(() => setState("idle"), 4000);
    }
  };

  const label =
    state === "busy"
      ? "Refreshing…"
      : state === "done"
        ? "Live site updated"
        : state === "error"
          ? "Refresh failed"
          : "Refresh live site";

  return (
    <button
      type="button"
      className={`zk-hero__btn zk-hero__btn--ghost${state === "done" ? " is-done" : ""}${state === "error" ? " is-error" : ""}`}
      onClick={handleRefresh}
      disabled={state === "busy"}
      aria-live="polite"
      title="Clear page cache so recent edits appear live immediately"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={state === "busy" ? "zk-spin" : undefined}
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
        <path d="M16 16h5v5" />
      </svg>
      <span>{label}</span>
    </button>
  );
}
