import "./styles/base.css";
import "./styles/events.css";
import "./venues/event-venues.css";
import { eventBySlug, yessEvents } from "./event-data";
import { initSpaNavigation } from "./spa-navigation";
import venueIndex from "./venues/venue-index.generated.json";
import type { Venue } from "./venues/types.ts";
import type { ProgramEvent } from "./venues/event-types.ts";

export function mountEventsPage() {
const page = document.querySelector<HTMLElement>("[data-events-page]");
if (!page || page.dataset.mounted === "true") return;
page.dataset.mounted = "true";
initSpaNavigation();

const menuButton = document.querySelector<HTMLButtonElement>(".events-nav__menu");
const menuPanel = document.getElementById("eventsMenu");
if (menuButton && menuPanel) {
  const closeMenu = () => {
    menuPanel.hidden = true;
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
  };
  menuButton.addEventListener("click", () => {
    const open = menuPanel.hidden;
    menuPanel.hidden = !open;
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  });
  menuPanel.addEventListener("click", event => {
    if ((event.target as HTMLElement).closest("a")) closeMenu();
  });
  addEventListener("keydown", event => {
    if (event.key === "Escape" && !menuPanel.hidden) {
      closeMenu();
      menuButton.focus();
    }
  });
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[character] ?? character));

const venues = new Map((venueIndex as Venue[]).map(v=>[v.id,v]));
const directionsUrl = (id: string) => {
  const url=new URL(location.href), at=url.pathname.indexOf("/events/");
  url.pathname=url.pathname.slice(0,at+1)+"venues/"; url.search=""; url.hash="";
  url.searchParams.set("to",id); return url.href;
};
const venueList = (event?: ProgramEvent) => {
  if (!event?.venues.length) return '<p class="event-venue-item">Venue to be announced</p>';
  return event.venues.map(item=>{
    const v=item.venueId ? venues.get(item.venueId) : undefined;
    return `<div class="event-venue-item"><div><span>${escapeHtml(item.display)}</span>${v?.hallName ? `<small>${escapeHtml(v.hallName)}</small>` : ""}${item.note ? `<small>${escapeHtml(item.note)}</small>` : ""}</div>
      ${v ? `<a class="event-tile__directions" href="${escapeHtml(directionsUrl(v.id))}">Get Directions <span aria-hidden="true">→</span></a>` : ""}</div>`;
  }).join("");
};

const grid = document.querySelector<HTMLElement>("[data-event-grid]");
if (grid) {
  grid.innerHTML = yessEvents.map((event, index) => {
    return `
    <article class="event-tile" data-reveal style="--tile-order:${index}">
      <a class="event-tile__main" href="./detail.html?event=${encodeURIComponent(event.slug)}" aria-label="Open event details for ${escapeHtml(event.title)}">
      <div class="event-tile__poster-wrap">
        <img class="event-tile__poster" src="${escapeHtml(event.poster)}" alt="${escapeHtml(event.title)} event poster" loading="lazy" decoding="async">
        <span class="event-tile__open" aria-hidden="true">↗</span>
      </div>
      <div class="event-tile__info">
        <p class="event-tile__eyebrow">${escapeHtml(event.kicker)}</p>
        <h2>${escapeHtml(event.title)}</h2>
        <p class="event-tile__summary">${escapeHtml(event.subtitle)}</p>
        <span class="event-tile__date">19 DEC 2026 <i aria-hidden="true"></i> MBCET</span>
        <span class="event-tile__venue">${escapeHtml(event.program?.timeSlot || "Time to be announced")}</span>
      </div>
      </a><div class="event-venue-list">${venueList(event.program)}</div>
    </article>`;
  }).join("");
}

const detailRoot = document.querySelector<HTMLElement>("[data-event-detail]");
if (detailRoot) {
  const slug = new URLSearchParams(location.search).get("event") ?? "";
  const event = eventBySlug(slug);
  if (event) {
    const title = escapeHtml(event.title);
    const speakerMarkup = event.speaker ? `
      <section class="events-speaker" aria-labelledby="speakerTitle" data-reveal>
        <p class="events-speaker__eyebrow">Speaker spotlight</p>
        <div class="events-speaker__content">
          <h2 id="speakerTitle">${escapeHtml(event.speaker)}</h2>
          <p class="events-speaker__role">${escapeHtml(event.role ?? "Featured speaker")}</p>
          <p class="events-speaker__description">${escapeHtml(event.speaker)} is joining IEEE YESS 2026 to share insights connected to ${title}. Be part of the conversation and discover new ideas to take forward.</p>
        </div>
      </section>` : "";
    detailRoot.innerHTML = `
      <section class="events-detail" aria-labelledby="eventTitle">
        <figure class="events-detail__poster" data-reveal>
          <img src="${escapeHtml(event.poster)}" alt="${title} event poster" fetchpriority="high">
        </figure>
        <div class="events-detail__copy" data-reveal>
          <a class="events-back" href="./">All events</a>
          <p class="events-kicker">IEEE YESS’26 presents · ${escapeHtml(event.kicker)}</p>
          <h1 class="events-detail__title" id="eventTitle">${title}</h1>
          <p class="events-detail__subtitle">${escapeHtml(event.subtitle)}</p>
          <p class="events-detail__description">${escapeHtml(event.description)} ${escapeHtml(event.organizer)}.</p>
          <div class="events-meta-strip" aria-label="Event information">
            <div class="events-meta-item"><span class="events-fact__label">Date</span><span class="events-fact__value">19 December 2026</span></div>
            <div class="events-meta-item"><span class="events-fact__label">Location</span><span class="events-fact__value">MBCET · Trivandrum</span></div>
            <div class="events-meta-item"><span class="events-fact__label">Time</span><span class="events-fact__value">${escapeHtml(event.program?.timeSlot || "Time to be announced")}</span></div>
          </div>
          <div class="event-venue-list event-venue-list--detail">${venueList(event.program)}</div>
          <section class="events-callout" aria-labelledby="registrationTitle">
            <div><p class="events-callout__label">Be ready to build</p><h2 id="registrationTitle">Registration</h2><p>Registrations will open soon.</p></div>
            <span class="events-status">Opening soon</span>
          </section>
          <p class="events-poc"><span><strong>Point of contact</strong></span><span>Details will be announced soon.</span></p>
        </div>
      </section>${speakerMarkup}`;
    document.title = `${event.title} · IEEE YESS 2026`;
    document.querySelector('meta[name="description"]')?.setAttribute("content", `${event.title} at IEEE YESS 2026. 19 December 2026 at MBCET, Trivandrum.`);
  } else {
    detailRoot.innerHTML = '<div class="events-not-found"><p class="events-kicker">IEEE YESS’26 · Events</p><h1>Event not found</h1><a class="events-back" href="./">Return to all events</a></div>';
  }
}

const special=document.querySelector<HTMLElement>("[data-special-event-meta]");
if (special) {
  const event=eventBySlug(special.dataset.specialEventMeta ?? "");
  special.innerHTML=`<p>${escapeHtml(event?.program?.timeSlot || "Time to be announced")}</p>${venueList(event?.program)}`;
}

if (page && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  page.addEventListener("pointermove", event => {
    const bounds = page.getBoundingClientRect();
    page.style.setProperty("--pointer-x", `${event.clientX - bounds.left}px`);
    page.style.setProperty("--pointer-y", `${event.clientY - bounds.top}px`);
  }, { passive: true });

  page.querySelectorAll<HTMLElement>(".events-card").forEach(card => {
    card.addEventListener("pointermove", event => {
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      card.style.setProperty("--pointer-x", `${x * 100}%`);
      card.style.setProperty("--pointer-y", `${y * 100}%`);
    }, { passive: true });
  });
}

if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        reveal.unobserve(entry.target);
      }
    }
  }, { threshold: 0.12 });
  document.querySelectorAll("[data-reveal]").forEach(item => reveal.observe(item));
}
}

if (document.querySelector("[data-events-page]")) mountEventsPage();
