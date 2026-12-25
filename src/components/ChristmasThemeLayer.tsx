"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowIcon } from "./Icons";

const BANNER_KEY = "zirka_xmas_banner_dismissed_2026";
const SNOW_KEY = "zirka_xmas_snow_paused_2026";

type Flake = {
  left: string;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
  star?: boolean;
};

// Deterministic flakes so SSR and client markup match with zero hydration drift.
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

export default function ChristmasThemeLayer() {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [snowPaused, setSnowPaused] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        if (sessionStorage.getItem(BANNER_KEY) === "1") setBannerDismissed(true);
        if (sessionStorage.getItem(SNOW_KEY) === "1") setSnowPaused(true);
      } catch {
        // Ignore storage restrictions in private browsing.
      }
    });
  }, []);

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      sessionStorage.setItem(BANNER_KEY, "1");
    } catch {
      // Ignore storage errors.
    }
  };

  const toggleSnow = () => {
    setSnowPaused((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(SNOW_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  };

  return (
    <>
      {!bannerDismissed && (
        <div className="xmas-bar" role="region" aria-label="Christmas holiday greeting and offer">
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
                Merry Christmas
              </span>
              <p className="xmas-bar__text">
                <strong>Season&rsquo;s Greetings from Zirka</strong>
                <span className="xmas-bar__sep" aria-hidden="true">&mdash;</span>
                <span>Launch your 2027 growth with Holiday &amp; New Year packages</span>
              </p>
            </div>

            <div className="xmas-bar__right">
              <Link className="xmas-bar__cta" href="/#pricing">
                Explore Offers
                <ArrowIcon />
              </Link>

              <button
                type="button"
                className="xmas-bar__motion"
                onClick={toggleSnow}
              >
                {snowPaused ? "Resume snow" : "Pause snow"}
              </button>

              <button
                type="button"
                className="xmas-bar__close"
                onClick={dismissBanner}
                aria-label="Dismiss Christmas banner"
                title="Dismiss"
              >
                &times;
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        className="xmas-snow"
        data-paused={snowPaused ? "true" : "false"}
        aria-hidden="true"
      >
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
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {bannerDismissed && !snowPaused && (
        <button
          type="button"
          className="xmas-snow-stop"
          onClick={toggleSnow}
        >
          Pause snow
        </button>
      )}
    </>
  );
}
