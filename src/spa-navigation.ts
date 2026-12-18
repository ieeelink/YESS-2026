type CachedPage = { body: HTMLElement; title: string; htmlClass: string };

const pageCache = new Map<string, CachedPage>();
let navigationReady = false;

const pageKey = (url: URL) => `${url.pathname}${url.search}`;
let renderedKey = pageKey(new URL(location.href));

async function renderRoute(url: URL, push: boolean) {
  const currentUrl = new URL(location.href);
  const currentKey = push ? pageKey(currentUrl) : renderedKey;
  if (document.body) {
    pageCache.set(currentKey, {
      body: document.body,
      title: document.title,
      htmlClass: document.documentElement.className,
    });
  }

  let cached = pageCache.get(pageKey(url));
  if (!cached) {
    const response = await fetch(url.href, { headers: { "X-Requested-With": "YESS-Navigation" } });
    if (!response.ok) throw new Error(`Navigation failed: ${response.status}`);
    const html = await response.text();
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const body = parsed.body;
    for (const element of body.querySelectorAll<HTMLElement>("[href], [src]")) {
      for (const attribute of ["href", "src"] as const) {
        const value = element.getAttribute(attribute);
        if (!value || value.startsWith("#") || value.startsWith("data:") || value.startsWith("mailto:") || value.startsWith("tel:")) continue;
        try { element.setAttribute(attribute, new URL(value, url).href); } catch { /* leave malformed optional URL untouched */ }
      }
    }
    cached = { body, title: parsed.title, htmlClass: parsed.documentElement.className };
  }

  if (push) history.pushState({ yessSpa: true }, "", `${url.pathname}${url.search}${url.hash}`);
<<<<<<< HEAD
  if (document.querySelector("[data-events-page]")) {
    const events=await import("./events");
    events.unmountEventsPage();
  }
  if (document.querySelector("[data-schedule-page]")) {
    const schedule=await import("./schedule");
    schedule.unmountSchedulePage();
  }
=======
>>>>>>> db0352fbd0e0e4c11e890b589ac73fb15dbd1e26
  document.body.replaceWith(cached.body);
  renderedKey=pageKey(url);
  document.title = cached.title;
  document.documentElement.className = `${cached.htmlClass} js`.trim();

<<<<<<< HEAD
  if (url.pathname.includes("/schedule")) {
    const schedule=await import("./schedule");
    schedule.mountSchedulePage();
  } else if (url.pathname.includes("/events")) {
    const events = await import("./events");
    events.mountEventsPage();
  } else if (url.pathname.includes("/venues")) {
=======
  if (url.pathname.includes("/venues")) {
>>>>>>> db0352fbd0e0e4c11e890b589ac73fb15dbd1e26
    const venues = await import("./venues/app");
    venues.mountVenuesPage();
  } else {
    const main = await import("./main");
    main.mountMainPage();
  }

  if (url.hash) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  } else {
    window.scrollTo(0, 0);
  }
}

export function initSpaNavigation() {
  if (navigationReady) return;
  navigationReady = true;
  document.addEventListener("click", event => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!anchor || anchor.target && anchor.target !== "_self" || anchor.hasAttribute("download")) return;
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    event.preventDefault();
    void renderRoute(url, true).catch(() => location.assign(url.href));
  });
  addEventListener("popstate", () => {
    void renderRoute(new URL(location.href), false).catch(() => location.reload());
  });
}
