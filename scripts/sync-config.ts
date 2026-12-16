export const SYNC_CONFIG = {
  sheets: ["SLT", "SB", "Startup", "Games"],
  publicFields: ["id", "sheet", "name", "track", "timeSlot", "organiser", "posterReleased", "venues"],
  venueFields: ["raw", "display", "venueId", "note"],
  headers: {
    event: ["Event"], time: ["Time Slot"], venue: ["Venue", "Location"], track: ["Track"],
    poster: ["Poster Released"], organiser: ["SLT/SB", "Startup", "Company/Volunteer"]
  }
} as const;
