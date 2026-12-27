"use client";

import { useEffect, useState } from "react";
import { useField } from "@payloadcms/ui";
import type { SelectFieldClientComponent } from "payload";
import { SITE_THEMES } from "../../lib/site-themes";
import { getForcedChristmasCampaign, getSeasonalCampaign, type SeasonalCampaign } from "../../lib/seasonal";

const formatAtlantaClock = (date: Date) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);

/**
 * Features → Theme: Executive Appearance Studio with live Atlanta clock,
 * active outcome preview, and browser-frame theme cards.
 */
const ThemePicker: SelectFieldClientComponent = ({ path }) => {
  const { value, setValue } = useField<string>({ path });
  const { value: autoHolidayRaw } = useField<boolean>({ path: "autoHolidayTheme" });
  const current = value || "emerald";
  const autoHoliday = autoHolidayRaw !== false;

  const [nowInfo, setNowInfo] = useState<{ clock: string; campaign: SeasonalCampaign | null } | null>(null);

  useEffect(() => {
    const refresh = () => {
      const now = new Date();
      setNowInfo({ clock: formatAtlantaClock(now), campaign: getSeasonalCampaign(now) });
    };
    refresh();
    const id = window.setInterval(refresh, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const selectedTheme = SITE_THEMES.find((t) => t.id === current) ?? SITE_THEMES[0];
  const seasonalCampaign = nowInfo?.campaign ?? null;
  const isManualChristmas = current === "christmas";
  const isAutoHolidayActive = !isManualChristmas && autoHoliday && Boolean(seasonalCampaign);
  const effectiveCampaign = isManualChristmas
    ? seasonalCampaign ?? getForcedChristmasCampaign()
    : isAutoHolidayActive
      ? seasonalCampaign
      : null;

  const effectiveTheme = effectiveCampaign
    ? SITE_THEMES.find((t) => t.id === "christmas") ?? selectedTheme
    : selectedTheme;

  const brandThemes = SITE_THEMES.filter((t) => t.id !== "christmas");
  const seasonalTheme = SITE_THEMES.find((t) => t.id === "christmas");

  const renderCard = (t: (typeof SITE_THEMES)[number], isSeasonal = false) => {
    const selected = current === t.id;
    const isLiveNow = effectiveTheme.id === t.id;
    const isPausedBase = selected && isAutoHolidayActive && !isSeasonal;

    return (
      <button
        key={t.id}
        type="button"
        role="radio"
        aria-checked={selected}
        className={`zk-theme${selected ? " zk-theme--selected" : ""}${isSeasonal ? " zk-theme--seasonal" : ""}`}
        onClick={() => setValue(t.id)}
      >
        <span className="zk-theme__preview" style={{ background: t.paper }}>
          <span className="zk-theme__chrome" aria-hidden="true">
            <span className="zk-theme__dots">
              <i />
              <i />
              <i />
            </span>
            <span className="zk-theme__url">zirkadigitalsolutions.com</span>
          </span>
          {isSeasonal && (
            <span className="zk-theme__garland" aria-hidden="true">
              <span className="zk-theme__garland-pill">Holiday Banner</span>
            </span>
          )}
          <span className="zk-theme__hero" style={{ background: t.hero }}>
            <span className="zk-theme__line" style={{ background: t.accent, width: "36%" }} />
            <span className="zk-theme__line zk-theme__line--lg" style={{ background: "#f4f1e8", width: "74%" }} />
            <span className="zk-theme__line" style={{ background: "#f4f1e8", width: "52%", opacity: 0.55 }} />
            <span className="zk-theme__btn-row">
              <span className="zk-theme__btn" style={{ background: t.accent }} />
              <span className="zk-theme__btn zk-theme__btn--ghost" />
            </span>
          </span>
          <span className="zk-theme__cards">
            <span className="zk-theme__card" style={{ background: t.card, borderColor: t.line }}>
              <span className="zk-theme__dot" style={{ background: t.accent }} />
              <span className="zk-theme__mini-line" style={{ background: t.hero, opacity: 0.25 }} />
            </span>
            <span className="zk-theme__card" style={{ background: t.card, borderColor: t.line }}>
              <span className="zk-theme__dot" style={{ background: t.secondary }} />
              <span className="zk-theme__mini-line" style={{ background: t.hero, opacity: 0.25 }} />
            </span>
          </span>
        </span>
        <span className="zk-theme__meta">
          <span className="zk-theme__name">
            <span>{t.name}</span>
            {selected ? (
              <span className={`zk-theme__badge${isPausedBase ? " zk-theme__badge--base" : ""}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                {isPausedBase ? "Base theme" : "Selected"}
              </span>
            ) : isLiveNow ? (
              <span className="zk-theme__badge zk-theme__badge--live">
                <span className="zk-theme__pulse" aria-hidden="true" />
                Live now
              </span>
            ) : isSeasonal ? (
              <span className="zk-theme__badge zk-theme__badge--muted">Manual override</span>
            ) : null}
          </span>
          <span className="zk-theme__desc">{t.description}</span>
          <span className="zk-theme__footer">
            <span className="zk-theme__swatches" aria-hidden="true">
              {[
                { color: t.hero, label: "Primary background" },
                { color: t.accent, label: "Accent / CTA" },
                { color: t.secondary, label: "Secondary tone" },
                { color: t.paper, label: "Light surface" },
              ].map((sw) => (
                <span key={sw.color} style={{ background: sw.color }} title={`${sw.label}: ${sw.color}`} />
              ))}
            </span>
            <span className="zk-theme__hint">
              {isPausedBase
                ? "Resumes Jan 6"
                : selected
                  ? "Ready to publish"
                  : isSeasonal
                    ? "Force festive year-round"
                    : "Click to select"}
            </span>
          </span>
        </span>
      </button>
    );
  };

  return (
    <div className="zk-themes">
      {/* Live Appearance Studio Header */}
      <div className="zk-ts-hero">
        <div className="zk-ts-hero__main">
          <div className="zk-ts-hero__eyebrow">
            <span>WEBSITE APPEARANCE STUDIO</span>
            {nowInfo && (
              <span className="zk-ts-clock" title="Holiday schedule follows Atlanta, Georgia (US Eastern Time)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                Atlanta: {nowInfo.clock}
              </span>
            )}
          </div>
          <div className="zk-ts-hero__status">
            <span
              className="zk-ts-hero__swatch"
              style={{
                background: `linear-gradient(135deg, ${effectiveTheme.hero} 50%, ${effectiveTheme.accent} 50%)`,
              }}
              aria-hidden="true"
            />
            <div>
              <h3 className="zk-ts-hero__title">
                {effectiveCampaign ? (
                  <>
                    Visitors see: <span>{effectiveCampaign.badge}</span>
                  </>
                ) : (
                  <>
                    Visitors see: <span>{selectedTheme.name}</span>
                  </>
                )}
              </h3>
              <p className="zk-ts-hero__sub">
                {isManualChristmas
                  ? "Christmas & Evergreen is manually selected as your theme. Pick a brand theme below to return to normal styling."
                  : isAutoHolidayActive && effectiveCampaign
                    ? `Automatic Holiday Mode is ON (${effectiveCampaign.headline}). Your base theme (${selectedTheme.name}) returns automatically on Jan 6 — or switch Automatic Holiday Mode OFF below and press Save anytime.`
                    : `Clean year-round brand look with no holiday banner or snowfall. Press Save at top right whenever you switch themes.`}
              </p>
            </div>
          </div>
        </div>
        <div className="zk-ts-hero__actions">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="zk-ts-hero__link"
          >
            Preview live site
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M7 17 17 7M9 7h8v8" />
            </svg>
          </a>
          <span className="zk-ts-hero__save-hint">Press Save (top right) to publish changes</span>
        </div>
      </div>

      {/* Core Brand Themes */}
      <div className="zk-ts-section">
        <div className="zk-ts-section__head">
          <h4>Brand colour palettes</h4>
          <span>Your permanent year-round website design</span>
        </div>
        <div className="zk-themes__grid" role="radiogroup" aria-label="Website theme">
          {brandThemes.map((t) => renderCard(t, false))}
          {seasonalTheme && renderCard(seasonalTheme, true)}
        </div>
      </div>
    </div>
  );
};

export default ThemePicker;
