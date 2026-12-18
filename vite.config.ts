import { defineConfig, type Connect, type Plugin } from "vite";
import { CONFIG } from "./src/content/config";
import { REGISTRATION_URL } from "./src/config/site";
import { watchEvents } from "./scripts/watch-events";
import { cta, directions, esc, faq, highlights, highlightsCount, marquee, notifyDialog, programme, socials, sponsors } from "./src/render/sections";


/**
 * Fills {{TOKENS}} in index.html from the content files at build time, so the facts live in one
 * place and the built HTML still contains them as plain text (readable without JavaScript, and by
 * crawlers). Runs before Vite's own HTML pass, so image paths in the generated markup are hashed
 * and copied like any other asset.
 */
function contentTokens(): Plugin {
  return {
    name: "yess-content-tokens",
    buildStart() {
      // Launch checklist: say out loud which facts are still missing.
      const todo = Object.entries({ REGISTER_URL: CONFIG.REGISTER_URL, SITE_URL: CONFIG.SITE_URL })
        .filter(([, v]) => !v).map(([k]) => k);
      if (!Object.values(CONFIG.SOCIALS).some(Boolean)) todo.push("SOCIALS");
      if (todo.length) this.warn(`CONFIG still empty (src/content/config.ts): ${todo.join(", ")}`);
      if (CONFIG.WHAT_LINE) this.warn(`CONFIG.WHAT_LINE is marked TODO-confirm: "${CONFIG.WHAT_LINE}"`);
    },
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        const site = CONFIG.SITE_URL as string | null;
        const meta = site
          ? `<link rel="canonical" href="${esc(site)}/">\n<meta property="og:url" content="${esc(site)}/">\n<meta property="og:image" content="${esc(site)}/og.jpg">\n<meta name="twitter:image" content="${esc(site)}/og.jpg">`
          : `<!-- TODO: set CONFIG.SITE_URL to emit canonical and absolute Open Graph URLs -->\n<meta property="og:image" content="og.jpg">\n<meta name="twitter:image" content="og.jpg">`;
        const map: Record<string, string> = {
          EVENT_NAME: esc(CONFIG.EVENT_NAME),
          EVENT_FULL_NAME: esc(CONFIG.EVENT_FULL_NAME),
          DATE_DAY_MONTH: esc(CONFIG.DATE_DAY_MONTH),
          DATE_DAY: esc(CONFIG.DATE_DAY_MONTH.split(" ")[0]),
          DATE_MONTH: esc(CONFIG.DATE_DAY_MONTH.split(" ").slice(1).join(" ")),
          DATE_YEAR: esc(CONFIG.DATE_YEAR),
          HOURS_LABEL: esc(CONFIG.HOURS_LABEL),
          HOURS_SHORT: esc(CONFIG.HOURS_SHORT),
          VENUE_NAME: esc(CONFIG.VENUE_NAME),
          VENUE_SHORT: esc(CONFIG.VENUE_SHORT),
          VENUE_L1: esc(CONFIG.VENUE_LINES[0]),
          VENUE_L2: esc(CONFIG.VENUE_LINES[1]),
          VENUE_CITY: esc(CONFIG.VENUE_CITY),
          ORGANIZED_BY: esc(CONFIG.ORGANIZED_BY),
          MARQUEE: marquee(),
          ABOUT: esc(CONFIG.ABOUT),
          WHAT_LINE: esc(CONFIG.WHAT_LINE ?? ""),
          WHAT: CONFIG.WHAT_LINE ? `<p class="about__what lede fade">${esc(CONFIG.WHAT_LINE)}</p>` : "",
          LINK_IEEE: esc(CONFIG.LINKS.ieee),
          LINK_KERALA: esc(CONFIG.LINKS.ieeeKerala),
          LINK_LINK: esc(CONFIG.LINKS.ieeeLink),
          LINK_YESS25: esc(CONFIG.LINKS.yess25),
          EVENTS_URL: esc(REGISTRATION_URL),
          WORDMARK: [..."IEEE YESS"].map((c, i) => `<span class="foot__mark-mask"><span class="ch" style="--i:${i}">${c === " " ? "&nbsp;" : c}</span></span>`).join(""),
          DIRECTIONS_URL: directions(),
          CTA: cta(),
          NAV_CTA: CONFIG.REGISTER_URL
            ? `<a class="nav__register" href="${esc(CONFIG.REGISTER_URL)}">Entry Pass</a>`
            : "",
          MOBILE_CTA: CONFIG.REGISTER_URL
            ? `<div class="mobile-register" id="mobileRegister" hidden>${cta()}</div>`
            : "",
          MENU_CTA: CONFIG.REGISTER_URL
            ? `<a href="${esc(CONFIG.REGISTER_URL)}">Get Entry Pass</a>`
            : `<a href="#notify" data-notify-open aria-haspopup="dialog">Get notified</a>`,
          HIGHLIGHTS: highlights(),
          HIGHLIGHTS_COUNT: highlightsCount(),
          PROGRAMME: programme(),
          SPONSORS: sponsors(),
          FAQ: faq(),
          NOTIFY_DIALOG: notifyDialog(),
          SOCIALS: socials(),
          SITE_META: meta,
        };
        return html.replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, k: string) => (k in map ? map[k] : m));
      },
    },
  };
}

function redirectEvents(): Plugin {
  const redirect: Connect.NextHandleFunction = (request, response, next) => {
    const pathname = request.url?.split("?", 1)[0] ?? "";
    if (!/^\/events(?:\/|$)/i.test(pathname)) {
      next();
      return;
    }
    response.writeHead(307, { Location: REGISTRATION_URL }).end();
  };

  return {
    name: "redirect-events",
    configureServer(server) {
      server.middlewares.use(redirect);
    },
    configurePreviewServer(server) {
      server.middlewares.use(redirect);
    },
  };
}

function pageRoutes(): Plugin {
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    if (/^\/(schedule|venues)(?:\?|$)/.test(req.url ?? "")) {
      req.url = req.url!.replace(/^\/(schedule|venues)/, "/$1/index.html");
    }
    next();
  };
  return {
    name: "page-routes",
    configureServer(server) { server.middlewares.use(rewrite); },
    configurePreviewServer(server) { server.middlewares.use(rewrite); },
  };
}

export default defineConfig({
  base: "./", // works from any sub-path or subdomain; the domain is never hard-coded
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  optimizeDeps: { include: ["react", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime", "framer-motion", "lenis"] },
<<<<<<< HEAD
  plugins: [contentTokens(), registrationUrlWarning(), pageRoutes(), posterAssets(), watchEvents()],
=======
  plugins: [contentTokens(), redirectEvents(), watchEvents()],
>>>>>>> db0352fbd0e0e4c11e890b589ac73fb15dbd1e26
  server: {
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/*.xlsx", "**/src/data/sync-report.*"] }
  },
  build: {
    target: "es2019",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 200,
    rollupOptions: {
      input: {
        main: "index.html",
<<<<<<< HEAD
        events: "events/index.html",
        schedule: "schedule/index.html",
=======
>>>>>>> db0352fbd0e0e4c11e890b589ac73fb15dbd1e26
        venues: "venues/index.html",
      },
    },
  }, // the logo and marks always ship as files, never inlined
});
