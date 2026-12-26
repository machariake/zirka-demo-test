import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowIcon } from "./Icons";
import type { SeasonalCampaign } from "@/lib/seasonal";

type Flake = {
  left: string;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
  star?: boolean;
};

// Deterministic flakes rendered purely in HTML + CSS (zero client JS, zero flash).
const FLAKES: Flake[] = [
  { left: "3%", size: 5, duration: 13, delay: -2, drift: 24, opacity: 0.55 },
  { left: "8%", size: 8, duration: 17, delay: -7, drift: -28, opacity: 0.45, star: true },
  { left: "13%", size: 4, duration: 11, delay: -4, drift: 18, opacity: 0.6 },
  { left: "19%", size: 6, duration: 15, delay: -11, drift: -22, opacity: 0.5 },
  { left: "24%", size: 4, duration: 12, delay: -1, drift: 30, opacity: 0.45 },
  { left: "30%", size: 9, duration: 19, delay: -9, drift: -26, opacity: 0.4, star: true },
  { left: "35%", size: 5, duration: 14, delay: -5, drift: 20, opacity: 0.55 },
  { left: "41%", size: 4, duration: 10, delay: -8, drift: -16, opacity: 0.5 },
  { left: "47%", size: 7, duration: 16, delay: -3, drift: 28, opacity: 0.48, star: true },
  { left: "53%", size: 5, duration: 13, delay: -10, drift: -24, opacity: 0.52 },
  { left: "59%", size: 4, duration: 11, delay: -6, drift: 22, opacity: 0.58 },
  { left: "64%", size: 8, duration: 18, delay: -12, drift: -30, opacity: 0.42, star: true },
  { left: "70%", size: 5, duration: 14, delay: -2, drift: 18, opacity: 0.55 },
  { left: "76%", size: 6, duration: 15, delay: -8, drift: -20, opacity: 0.48 },
  { left: "82%", size: 9, duration: 20, delay: -5, drift: 26, opacity: 0.4, star: true },
  { left: "87%", size: 4, duration: 12, delay: -9, drift: -18, opacity: 0.55 },
  { left: "92%", size: 6, duration: 16, delay: -4, drift: 20, opacity: 0.5 },
  { left: "96%", size: 5, duration: 13, delay: -11, drift: -24, opacity: 0.5 },
];

const LIGHT_COLORS = ["#f0c96b", "#e54858", "#38b377", "#fff6dc"];

function HolidayIcon({ kind }: { kind: SeasonalCampaign["icon"] }) {
  if (kind === "gift") {
    return (
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="8" width="18" height="4" rx="1" />
        <path d="M12 8v13" />
        <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
        <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
      </svg>
    );
  }
  if (kind === "sparkle") {
    return (
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" />
      </svg>
    );
  }
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
    </svg>
  );
}

export default function ChristmasThemeLayer({ campaign }: { campaign: SeasonalCampaign }) {
  return (
    <>
      <div className="xmas-bar" role="region" aria-label={`${campaign.badge} holiday greeting and offer`}>
        <div className="xmas-bar__lights" aria-hidden="true">
          {Array.from({ length: 24 }).map((_, i) => (
            <span
              key={i}
              className="xmas-bulb"
              style={{
                backgroundColor: LIGHT_COLORS[i % LIGHT_COLORS.length],
                animationDelay: `${(i % 4) * 0.75}s`,
              }}
            />
          ))}
        </div>

        <div className="wrap xmas-bar__inner">
          <div className="xmas-bar__offer">
            <span className="xmas-badge">
              <HolidayIcon kind={campaign.icon} />
              {campaign.badge}
            </span>
            <p className="xmas-bar__text">
              <strong>{campaign.headline}</strong>
              <span className="xmas-bar__sep" aria-hidden="true">&mdash;</span>
              <span>{campaign.subtext}</span>
            </p>
          </div>

          <div className="xmas-bar__right">
            <Link className="xmas-bar__cta" href="/#pricing">
              {campaign.ctaLabel}
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </div>

      {campaign.snow && (
        <div className="xmas-snow" aria-hidden="true">
          {FLAKES.map((f, i) => (
            <span
              key={i}
              className={f.star ? "xmas-flake xmas-flake--star" : "xmas-flake"}
              style={
                {
                  left: f.left,
                  width: `${f.size}px`,
                  height: `${f.size}px`,
                  "--xmas-dur": `${f.duration}s`,
                  "--xmas-delay": `${f.delay}s`,
                  "--xmas-drift": `${f.drift}px`,
                  "--xmas-op": String(f.opacity),
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
