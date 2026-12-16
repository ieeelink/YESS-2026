import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Campus, Floor, Washroom } from "../src/venues/types.ts";
import { withWashrooms } from "../src/venues/washrooms.ts";

const root = join(process.cwd(), "src/venues/data");
export const campus: Campus = JSON.parse(readFileSync(join(root, "campus.json"), "utf8"));
const rawFloors: Floor[] = readdirSync(join(root, "floors")).filter(f => f.endsWith(".json"))
  .sort().map(f => JSON.parse(readFileSync(join(root, "floors", f), "utf8")) as Floor);
const washrooms = JSON.parse(readFileSync(join(root,"washrooms.json"),"utf8")) as Washroom[];
export const floors = withWashrooms(rawFloors,washrooms);
