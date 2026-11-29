/**
 * IEEE YESS 2026: every fact the site states, in one place.
 *
 * Anything marked TODO is not confirmed yet. While a value is `null` the site shows a designed
 * fallback (for example "Registration opens soon") instead of a dead link. Fill the value in and
 * rebuild: nothing else needs to change.
 */
export const CONFIG = {
  EVENT_NAME: "IEEE YESS 2026",
  EVENT_FULL_NAME: "Yearly Engineering Students Summit",

  /** Provisional: one day, 9:00 AM to 6:00 PM IST. The countdown runs to START. */
  START: "2026-12-19T09:00:00+05:30",
  END: "2026-12-19T18:00:00+05:30",
  DATE_DAY_MONTH: "19 December",
  DATE_YEAR: "2026",
  HOURS_LABEL: "9:00 AM – 6:00 PM IST",
  /** The same hours, short, for the hero's info line. */
  HOURS_SHORT: "9 AM – 6 PM IST",

  VENUE_NAME: "Mar Baselios College of Engineering and Technology (Autonomous)",
  /** The hero line and the final call use the short name; the venue section sets it in two lines. */
  VENUE_SHORT: "Mar Baselios College of Engineering and Technology",
  VENUE_LINES: ["Mar Baselios College of", "Engineering and Technology"],
  VENUE_CITY: "Thiruvananthapuram",
  ORGANIZED_BY: "Organized by IEEE LINK under the IEEE Kerala Section",

  /**
   * TODO-confirm: a one-line "what", set under the About statement (it crowded the hero). Edit the
   * wording, or set it to null to remove the line entirely (nothing else changes).
   */
  WHAT_LINE: "A one-day IEEE summit for engineering students across Kerala." as string | null,

  ABOUT:
    "IEEE YESS is the Yearly Engineering Students Summit, an annual IEEE gathering for engineering students. It is a space to learn, connect and build alongside fellow students.",

  /** Registration portal. While null the primary action reads "Registration opens soon". */
  REGISTER_URL: "https://portal.yess.ieee-link.org/entry" as string | null,
  /** TODO: 2026 social handles (full URLs). Hidden while null. */
  SOCIALS: {
    instagram: null as string | null,
    linkedin: null as string | null,
    youtube: null as string | null,
    whatsapp: null as string | null,
  },
  /** TODO: final site URL, no trailing slash (used for canonical and Open Graph tags). */
  SITE_URL: null as string | null,

  /** Verified on last year's site (yess.ieee-link.org) and in assets/reference/CONTENT.md. */
  LINKS: {
    ieee: "https://www.ieee.org/",
    ieeeKerala: "https://ieeekerala.org/",
    ieeeLink: "https://ieee-link.org/",
    /** Last year's site, linked from the earlier YESS build. If the 2026 site is deployed to this same domain, change it. */
    yess25: "https://yess25.ieee-link.org",
  },
  /**
   * The organizer marquee in the hero. Real files from assets/partners, used exactly as supplied.
   * Native sizes: ieee-kerala-section.png 216x53, ieee-link.png 314x76, ieee.png 1192x348.
   * `hh` is the displayed height in CSS px on desktop, chosen for equal visual weight rather than equal
   * boxes: the IEEE mark's letters fill its whole box, the Kerala Section flag carries small type.
   * Never above half the native height, so nothing is upscaled on 2x screens.
   */
  ORGANIZERS: [
    { name: "IEEE Kerala Section", file: "ieee-kerala-section.png", w: 216, h: 53, hh: 26 },
    { name: "IEEE LINK", file: "ieee-link.png", w: 314, h: 76, hh: 27 },
    { name: "IEEE", file: "ieee.png", w: 1192, h: 348, hh: 21 },
    { name: "MBCET IEEE Student Branch", file: "mbcet-ieee-student-branch-transparent.png", w: 377, h: 187, hh: 40 },
  ],
} as const;

/** Google Maps destination for the host campus. */
export const directionsUrl = () =>
  "https://www.google.com/maps/place/Mar+Baselios+College+of+Engineering+and+Technology+(Autonomous)/@8.5490531,76.9385222,17z/data=!3m1!4b1!4m6!3m5!1s0x3b05b93fa775ed55:0x6f7096ccc9590ffc!8m2!3d8.5490531!4d76.9385222!16zL20vMGNkcjk4?entry=ttu&g_ep=EgoyMDI2MTExNS4wIKXMDSoASAFQAw%3D%3D";
