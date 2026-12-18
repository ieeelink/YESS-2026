import type { ProgramEvent } from "../venues/event-types";

export interface ScheduleVenue {
  hall: string;
  display: string;
  venueId: string | null;
}

export interface GeneralItem {
  id: string;
  text: string;
  kind: "main" | "break";
  venue: ScheduleVenue;
  start: string | null;
  end: string | null;
  timeNote?: string;
}

export interface ScheduleData {
  generalItems: GeneralItem[];
  events: ProgramEvent[];
}

