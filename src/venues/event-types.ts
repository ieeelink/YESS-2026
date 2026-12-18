export interface EventVenue { raw: string; display: string; venueId: string | null; hallName?: string; note?: string }
export interface ProgramEvent {
  id: string; sheet: string; name: string; track: string; timeSlot: string;
  organiser: string; posterReleased: boolean; venues: EventVenue[];
  start: string | null; end: string | null; timeNote?: string;
}
