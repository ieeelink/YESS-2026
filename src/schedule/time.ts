export interface ScheduleTime {
  start: string | null;
  end: string | null;
  extraText: boolean;
}

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const minutes = (h: number, m: number, period?: string): number | null => {
  if (m > 59 || h > 23 || (period && (h < 1 || h > 12))) return null;
  return (period ? h % 12 + (period.toLowerCase() === "pm" ? 12 : 0) : h) * 60 + m;
};

export function parseScheduleTime(raw: string): ScheduleTime {
  const text = raw.trim();
  const range = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|[-–—])\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i.exec(text);
  if (range) {
    let start = minutes(+range[1], +(range[2] ?? 0), range[3] || range[6]);
    let end = minutes(+range[4], +(range[5] ?? 0), range[6] || range[3]);
    if (start !== null && end !== null) {
      if (!range[3] && range[6] && start >= end) start -= 720;
      if (range[3] && !range[6] && end <= start) end += 720;
      if (start >= 0 && end > start && end < 1440) {
        return { start: clock(start), end: clock(end), extraText: text !== range[0].trim() };
      }
    }
    return { start: null, end: null, extraText: false };
  }
  const single = /\b(\d{1,2}):(\d{2})\s*(am|pm)?\b|\b(\d{1,2})\s*(am|pm)\b/i.exec(text);
  if (single) {
    const value = minutes(+(single[1] ?? single[4]), +(single[2] ?? 0), single[3] ?? single[5]);
    if (value !== null) return { start: clock(value), end: null, extraText: text !== single[0].trim() };
  }
  return { start: null, end: null, extraText: false };
}

export function formatScheduleTime(start: string | null, end: string | null): string {
  const label = (value: string) => {
    const [h, m] = value.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  };
  return start ? `${label(start)}${end ? ` – ${label(end)}` : ""}` : "Time to be announced";
}
