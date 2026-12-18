import type { ProgramEvent } from "../venues/event-types";
import type { GeneralItem } from "./types";

export type ScheduleCard =
  | { kind: "event"; event: ProgramEvent }
  | { kind: "main"; items: GeneralItem[] }
  | { kind: "break"; item: GeneralItem };
export interface ScheduleGroup { start: string | null; cards: ScheduleCard[] }

const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const venueKey = (card: ScheduleCard) => {
  const venue = card.kind === "event" ? card.event.venues.find(v => v.venueId) ?? card.event.venues[0]
    : card.kind === "main" ? card.items[0].venue : card.item.venue;
  if (!venue?.venueId) return "\uffff" + (venue?.display ?? "");
  const block = venue.display.match(/·\s*(\w+) Block/i)?.[1] ?? "";
  return block + " " + venue.display;
};
const name = (card: ScheduleCard) => card.kind === "event" ? card.event.name
  : card.kind === "main" ? card.items[0].text : card.item.text;
const start = (card: ScheduleCard) => card.kind === "event" ? card.event.start
  : card.kind === "main" ? card.items[0].start : card.item.start;
const hall = (item: GeneralItem) => item.venue.venueId ?? item.venue.hall;
const minute = (time: string) => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };

export function groupSchedule(events: ProgramEvent[], general: GeneralItem[]): ScheduleGroup[] {
  const compare = (a: ScheduleCard, b: ScheduleCard) => (start(a) ?? "99:99").localeCompare(start(b) ?? "99:99")
    || natural.compare(venueKey(a), venueKey(b)) || natural.compare(name(a), name(b));
  const generalCards = general.map((item): ScheduleCard => item.kind === "break"
    ? { kind: "break", item } : { kind: "main", items: [item] }).sort(compare);
  const combined: ScheduleCard[] = [];
  for (const card of generalCards) {
    const previous = combined[combined.length - 1];
    if (card.kind === "main" && previous?.kind === "main") {
      const last = previous.items[previous.items.length - 1], next = card.items[0];
      const gap = last.end ?? last.start;
      if (hall(last) && hall(last) === hall(next) && gap && next.start && minute(next.start) - minute(gap) <= 30) {
        previous.items.push(next);
        continue;
      }
    }
    combined.push(card);
  }
  // Parallel sessions do not interrupt consecutive items in the same hall.
  const entries = [...combined, ...events.map((event): ScheduleCard => ({ kind: "event", event }))].sort(compare);
  const groups: ScheduleGroup[] = [];
  for (const card of entries) {
    const time = start(card);
    const last = groups[groups.length - 1];
    if (last && last.start === time) last.cards.push(card);
    else groups.push({ start: time, cards: [card] });
  }
  return groups;
}
