import { useEffect, useMemo, useState } from "react";
import { LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import scheduleJson from "../data/schedule.generated.json";
import { CONFIG } from "../content/config";
import type { EventVenue, ProgramEvent } from "../venues/event-types";
import type { GeneralItem, ScheduleVenue } from "./types";
import { groupSchedule, type ScheduleCard } from "./groups";
import { formatScheduleTime } from "./time";

const tracks = ["All", "Innovate", "Demonstrate", "Celebrate"] as const;
type Track = typeof tracks[number];
const groups = groupSchedule(scheduleJson.events as ProgramEvent[], scheduleJson.generalItems as GeneralItem[]);

export function kolkataClock(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(now);
  const part = (name: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === name)?.value ?? "";
  return { date: `${part("year")}-${part("month")}-${part("day")}`, time: `${part("hour")}:${part("minute")}` };
}

function Pin() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>
  </svg>;
}
function Cup() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M3 8h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8Zm14 1h2a3 3 0 0 1 0 6h-2M2 22h18M7 2v3m5-3v3"/>
  </svg>;
}
function VenueLink({ venue }: { venue: Pick<EventVenue | ScheduleVenue, "display" | "venueId"> }) {
  if (!venue.display) return <span>Venue to be announced</span>;
  return venue.venueId
    ? <a className="schedule-venue-link" href={`/venues?to=${encodeURIComponent(venue.venueId)}`}
        title="Get directions" aria-label={`${venue.display}, Get directions`}><Pin/><span>{venue.display}</span><small>Get directions</small></a>
    : <span className="schedule-venue-text"><Pin/>{venue.display}</span>;
}
function TimeLabel({ start, end, note }: { start: string | null; end: string | null; note?: string }) {
  return <span className="schedule-time" title={note}>{formatScheduleTime(start, end)}</span>;
}
function Card({ card, clock }: { card: ScheduleCard; clock: ReturnType<typeof kolkataClock> }) {
  const live = (start: string | null, end: string | null) =>
    clock.date === CONFIG.START.slice(0, 10) && !!start && !!end && start <= clock.time && clock.time < end;
  const livePill = <span className="schedule-live">Live</span>;
  if (card.kind === "break") {
    const item = card.item;
    return <article className="schedule-break"><Cup/><div><strong>{item.text}</strong>
      {(item.venue.hall || item.venue.display) && <div className="schedule-break-venue"><VenueLink venue={item.venue}/></div>}</div>
      <TimeLabel start={item.start} end={item.end} note={item.timeNote}/>{live(item.start, item.end) && livePill}</article>;
  }
  if (card.kind === "main") {
    const venue = card.items[0].venue;
    return <article className="schedule-main">
      <div className="schedule-card-heading">Main event · {venue.hall || venue.display || "Venue to be announced"}</div>
      <ul>{card.items.map(item => <li key={item.id}>
        <TimeLabel start={item.start} end={item.end} note={item.timeNote}/><strong>{item.text}</strong>
        {live(item.start, item.end) && livePill}</li>)}</ul>
      {venue.venueId && <div className="schedule-main-venue"><VenueLink venue={venue}/></div>}
    </article>;
  }
  const event = card.event;
  const venue = event.venues[0];
  const track = tracks.find(t => t !== "All" && t.toLowerCase() === event.track.toLowerCase());
  return <article className={`schedule-card schedule-card--${track?.toLowerCase() ?? "other"}`}>
    <div className="schedule-card-heading">{venue?.hallName || venue?.display || "Venue to be announced"}</div>
    <h3>{event.name}</h3>
    {(event.track || event.organiser) && <p className="schedule-meta">{[event.track, event.organiser].filter(Boolean).join(" · ")}</p>}
    <div className="schedule-card-time"><TimeLabel start={event.start} end={event.end} note={event.timeNote}/>
      {live(event.start, event.end) && livePill}</div>
    <div className="schedule-card-venues">{event.venues.length
      ? event.venues.map((v, i) => <VenueLink key={i} venue={v}/>)
      : <VenueLink venue={{ display: "", venueId: null }}/>}</div>
  </article>;
}

export function SchedulePage() {
  const [track, setTrack] = useState<Track>("All");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [clock, setClock] = useState(() => kolkataClock(new Date()));
  const reduced = useReducedMotion();
  useEffect(() => {
    const timer = window.setInterval(() => setClock(kolkataClock(new Date())), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const visible = useMemo(() => groups.map(group => ({
    ...group, cards: group.cards.filter(card => track === "All" ||
      (card.kind === "event" && card.event.track.toLowerCase() === track.toLowerCase()))
  })).filter(group => group.cards.length), [track]);
  const select = (value: Track) => { setTrack(value); setExpanded(new Set()); };
  return <LazyMotion features={domAnimation} strict>
    <main className="schedule-shell">
      <div className="schedule-filters" role="group" aria-label="Filter by track">
        {tracks.map(t => <button key={t} type="button" aria-pressed={track === t} onClick={() => select(t)}>{t}</button>)}
      </div>
      <section className="schedule-panel" aria-labelledby="schedule-title">
        <header className="schedule-panel-header"><h1 id="schedule-title">Schedule</h1>
          <span className="schedule-date">{CONFIG.DATE_DAY_MONTH} {CONFIG.DATE_YEAR}</span></header>
        {visible.map(group => {
          const key = group.start ?? "unknown";
          const isOpen = track !== "All" || expanded.has(key);
          const cards = isOpen ? group.cards : group.cards.slice(0, 6);
          return <section className="schedule-group" key={key}>
            <div className="schedule-group-heading"><h2>{group.start ? formatScheduleTime(group.start, null) : "Time to be announced"}</h2>
              {group.cards.length >= 2 && <span className="schedule-count">{group.cards.length} parallel events</span>}</div>
            <div className={`schedule-grid${group.cards.length === 1 ? " schedule-grid--single" : ""}`}>
              {cards.map((card, index) => <m.div key={card.kind === "event" ? card.event.id : card.kind === "main" ? card.items[0].id : card.item.id}
                className={card.kind !== "event" ? "schedule-wide" : "schedule-grid-item"}
                initial={reduced ? false : { opacity: 0, y: 12 }} whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }} transition={{ duration: reduced ? 0 : 0.35, delay: reduced ? 0 : Math.min(index * 0.035, 0.15) }}>
                <Card card={card} clock={clock}/>
              </m.div>)}
            </div>
            {group.cards.length > 6 && !isOpen && <button className="schedule-expand" type="button"
              onClick={() => setExpanded(old => new Set([...old, key]))}>Show all {group.cards.length} events</button>}
          </section>;
        })}
        {!visible.length && <p className="schedule-empty">No events in this track.</p>}
      </section>
    </main>
  </LazyMotion>;
}
