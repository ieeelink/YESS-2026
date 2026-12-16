export function parseTimeSlot(raw: string): { start: number | null; end: number | null } {
  const text = raw.split("=")[0].trim().toLowerCase();
  const match = text.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|[-–—])\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*$/);
  if (!match || (!match[3] && !match[6])) return { start:null,end:null };
  const minutes = (h: number, m: number, period: string) => (h%12)*60+m+(period==="pm"?720:0);
  const h1=Number(match[1]), m1=Number(match[2]??0), h2=Number(match[4]), m2=Number(match[5]??0);
  if (h1<1 || h1>12 || h2<1 || h2>12 || m1>59 || m2>59) return {start:null,end:null};
  const end=minutes(h2,m2,match[6] || match[3]);
  let start=minutes(h1,m1,match[3] || match[6]);
  if (!match[3] && start>=end) start-=720;
  if (start<0 || end<=start) return {start:null,end:null};
  return {start,end};
}
