import type { Floor, Room, Washroom } from "./types.ts";

export function withWashrooms(floors: Floor[], washrooms: Washroom[]): Floor[] {
  const byFloor=new Map<string,Room[]>();
  for (const w of washrooms) {
    const label=w.label ?? (/^[A-Z]-\d/i.test(w.id) ? w.id : "Washroom");
    const room:Room={id:w.id,label,type:"facility",facility:"toilet",box:w.planBox,planBox:w.planBox,
      planPoints:w.planPoints,source:"plan",sourceLabel:w.sourceLabel,printedLabel:label,
      door:w.door,corridor:w.corridor,washroomKind:w.kind,confirmed:w.confirmed ?? true,doorSource:w.doorSource ?? "wall-midpoint",
      accessRoom:w.accessRoom};
    if (w.labelPoint) room.labelPoint=w.labelPoint;
    if (!byFloor.has(w.floor)) byFloor.set(w.floor,[]);
    byFloor.get(w.floor)!.push(room);
  }
  return floors.map(f=>f.planSource ? {...f,toilets:byFloor.get(f.id) ?? []} : f);
}
