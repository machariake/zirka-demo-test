"use client";

import { useEffect, useId, useState } from "react";
import { useField } from "@payloadcms/ui";
import type { CheckboxFieldClientComponent } from "payload";
import { getSeasonalCampaign, type SeasonalCampaign } from "../../lib/seasonal";
import { SITE_THEMES } from "../../lib/site-themes";

type StageItem = {
  id: SeasonalCampaign["id"] | "base";
  dates: string;
  label: string;
  detail: string;
};

const HOLIDAY_STAGES: StageItem[] = [
  { id: "festive-season", dates: "Dec 1 – 23", label: "Festive Season", detail: "Holiday banner & soft snow" },
  { id: "christmas", dates: "Dec 24 – 25", label: "Merry Christmas", detail: "Christmas greeting & snow" },
  { id: "boxing-day", dates: "Dec 26", label: "Boxing Day", detail: "Boxing Day deals & snow" },
  { id: "year-end", dates: "Dec 27 – 31", label: "Year-End Deals", detail: "New-year lock-in offers" },
  { id: "new-year", dates: "Jan 1 – 5", label: "Happy New Year", detail: "Fresh year banner (no snow)" },
  { id: "base", dates: "Jan 6 – Nov 30", label: "Auto-Reverts", detail: "Your base brand theme" },
];

/**
 * Features → Theme → Automatic Holiday Themes control:
 * Accessible switch + live Atlanta schedule status + 6-stage annual calendar.
 */
const HolidayScheduleField: CheckboxFieldClientComponent = ({ path }) => {
  const inputId = useId();
  const { value, setValue } = useField<boolean>({ path });
  const { value: siteThemeVal } = useField<string>({ path: "siteTheme" });
  const enabled = value !== false;
  const baseThemeId = siteThemeVal || "emerald";
  const baseThemeName = SITE_THEMES.find((t) => t.id === baseThemeId)?.name ?? "Emerald & Copper";
  const isManualChristmas = baseThemeId === "christmas";

  const [activeCampaign, setActiveCampaign] = useState<SeasonalCampaign | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => {
      setActiveCampaign(getSeasonalCampaign(new Date()));
      setMounted(true);
    };
    sync();
    const timer = window.setInterval(sync, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeStageId: StageItem["id"] = activeCampaign ? activeCampaign.id : "base";

  return (
    <div className={`zk-hs${enabled ? " is-on" : " is-off"}`}>
      <div className="zk-hs__top">
        <div className="zk-hs__info">
          <div className="zk-hs__title-row">
            <label htmlFor={inputId} className="zk-hs__title">
              Automatic holiday themes
            </label>
            {mounted && (
              <span
                className={`zk-hs__pill ${
                  isManualChristmas
                    ? "zk-hs__pill--warn"
                    : enabled && activeCampaign
                      ? "zk-hs__pill--live"
                      : enabled
                        ? "zk-hs__pill--armed"
                        : "zk-hs__pill--off"
                }`}
              >
                <span className="zk-hs__pill-dot" aria-hidden="true" />
                {isManualChristmas
                  ? "Overridden by Christmas theme above"
                  : enabled && activeCampaign
                    ? `Active today (EST): ${activeCampaign.badge}`
                    : enabled
                      ? "Armed · Next starts Dec 1"
                      : `OFF · Using ${baseThemeName}`}
              </span>
            )}
          </div>
          <p className="zk-hs__desc">
            Runs automatically every year on <strong>Atlanta, GA time (US Eastern)</strong> from Dec 1 to Jan 5, then
            switches back to <strong>{baseThemeName}</strong> on Jan 6. Visitors cannot pause or dismiss holiday themes
            — only Super Admins can turn them on or off here.
          </p>
        </div>

        <label htmlFor={inputId} className="zk-switch-wrap">
          <input
            id={inputId}
            type="checkbox"
            role="switch"
            className="zk-switch__input"
            checked={enabled}
            onChange={(e) => setValue(e.target.checked)}
            {...({ switch: "" } as Record<string, string>)}
          />
          <span className="zk-switch__track" aria-hidden="true">
            <span className="zk-switch__thumb" />
          </span>
          <span className="zk-switch__state">{enabled ? "ON" : "OFF"}</span>
        </label>
      </div>

      {/* 6-Stage Annual Schedule */}
      <div className="zk-hs__timeline" aria-label="Annual holiday theme schedule">
        {HOLIDAY_STAGES.map((stage) => {
          const isToday = mounted && activeStageId === stage.id;
          const isActiveOnSite = isToday && enabled && !isManualChristmas;
          const isBaseStage = stage.id === "base";
          return (
            <div
              key={stage.id}
              className={`zk-hs-step${isToday ? " is-today" : ""}${isActiveOnSite ? " is-live" : ""}${
                !enabled && !isBaseStage ? " is-muted" : ""
              }`}
            >
              <div className="zk-hs-step__head">
                <span className="zk-hs-step__dates">{stage.dates}</span>
                {isToday && (
                  <span className="zk-hs-step__now">
                    {enabled && !isManualChristmas ? "LIVE" : "TODAY"}
                  </span>
                )}
              </div>
              <strong className="zk-hs-step__label">
                {isBaseStage ? baseThemeName : stage.label}
              </strong>
              <span className="zk-hs-step__detail">
                {isBaseStage ? "Automatic revert" : stage.detail}
              </span>
            </div>
          );
        })}
      </div>

      <div className="zk-hs__foot">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4M12 16h.01" />
        </svg>
        <span>
          {enabled
            ? "Want to turn off the current holiday theme right now? Flip the switch above to OFF and press Save."
            : `Holiday themes are turned OFF. Press Save to keep ${baseThemeName} live even during Dec 1 – Jan 5.`}
        </span>
      </div>
    </div>
  );
};

export default HolidayScheduleField;
