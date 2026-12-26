import { wallTimeIn } from "./timezone";

export type SeasonalCampaign = {
  id: "festive-season" | "christmas" | "boxing-day" | "year-end" | "new-year";
  theme: "christmas";
  badge: string;
  headline: string;
  subtext: string;
  ctaLabel: string;
  heroBadge: string;
  icon: "snowflake" | "gift" | "sparkle";
  snow: boolean;
};

const HOLIDAY_TZ = "America/New_York"; // Atlanta, Georgia (US Eastern Time)

/**
 * Automatic recurring holiday schedule (Dec 1 – Jan 5 every year).
 * Outside this window it returns null so the website reverts automatically
 * to the base theme chosen in Admin → Setup → Features → Theme.
 */
export function getSeasonalCampaign(now: Date = new Date()): SeasonalCampaign | null {
  const { y, m, d } = wallTimeIn(now, HOLIDAY_TZ);

  if (m === 12) {
    const nextYear = y + 1;

    if (d === 26) {
      return {
        id: "boxing-day",
        theme: "christmas",
        badge: "Happy Boxing Day",
        headline: "Boxing Day Growth Deals Live",
        subtext: `Unwrap year-end packages for Social Media & Websites ahead of ${nextYear}`,
        ctaLabel: "Unwrap Offers",
        heroBadge: "Boxing Day · Start in 24h",
        icon: "gift",
        snow: true,
      };
    }

    if (d === 24 || d === 25) {
      return {
        id: "christmas",
        theme: "christmas",
        badge: "Merry Christmas",
        headline: "Merry Christmas from Zirka Digital Solutions",
        subtext: `Wishing you joy & growth — Holiday & ${nextYear} packages live`,
        ctaLabel: "Explore Offers",
        heroBadge: "Christmas · Start in 24h",
        icon: "snowflake",
        snow: true,
      };
    }

    if (d >= 27) {
      return {
        id: "year-end",
        theme: "christmas",
        badge: "Year-End Deals",
        headline: `Finish ${y} Strong — Ready for ${nextYear}`,
        subtext: `Lock in ${nextYear} Social Media & Website packages before Jan 1`,
        ctaLabel: "Lock In Offer",
        heroBadge: "Year-End · Start in 24h",
        icon: "sparkle",
        snow: true,
      };
    }

    return {
      id: "festive-season",
      theme: "christmas",
      badge: "Festive Season",
      headline: "Season’s Greetings from Zirka",
      subtext: `Launch your ${nextYear} growth with Holiday & New Year packages`,
      ctaLabel: "Explore Offers",
      heroBadge: "Holiday Offer · Start in 24h",
      icon: "snowflake",
      snow: true,
    };
  }

  if (m === 1 && d <= 5) {
    return {
      id: "new-year",
      theme: "christmas",
      badge: `Happy ${y}`,
      headline: `Happy New Year ${y} from Zirka`,
      subtext: `Kick off ${y} with a high-converting website & growth plan`,
      ctaLabel: "Start Your Year",
      heroBadge: `New Year ${y} · Start in 24h`,
      icon: "sparkle",
      snow: false,
    };
  }

  return null;
}

/** Fallback campaign if an admin manually forces the Christmas theme outside Dec–Jan. */
export function getForcedChristmasCampaign(now: Date = new Date()): SeasonalCampaign {
  const { y } = wallTimeIn(now, HOLIDAY_TZ);
  return {
    id: "christmas",
    theme: "christmas",
    badge: "Merry Christmas",
    headline: "Season’s Greetings from Zirka",
    subtext: `Launch your ${y + 1} growth with Holiday & New Year packages`,
    ctaLabel: "Explore Offers",
    heroBadge: "Christmas · Start in 24h",
    icon: "snowflake",
    snow: true,
  };
}
