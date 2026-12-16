import type { Campus, Venue } from "./types.ts";

export const normalizeSearch = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

export function searchVenues(venues: Venue[], campus: Campus, query: string): Venue[] {
  const term = normalizeSearch(query);
  if (!term) return venues;
  const names = new Map(campus.blocks.map(b => [b.id, b.name]));
  return venues.filter(v => [v.id, v.label, v.hallName ?? "", ...v.searchAliases, `${v.block} Block`,
    names.get(v.block) ?? ""].some(value => normalizeSearch(value).includes(term)));
}
