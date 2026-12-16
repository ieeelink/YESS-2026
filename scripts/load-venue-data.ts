import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CampusPlan, FloorPlan } from "../src/venues/types.ts";

const root = join(process.cwd(), "src/venues/data");
export const campus = JSON.parse(readFileSync(join(root, "campus.json"), "utf8")) as CampusPlan;
export const floors = readdirSync(join(root, "floors")).filter(name => name.endsWith(".json")).sort()
  .map(name => JSON.parse(readFileSync(join(root, "floors", name), "utf8")) as FloorPlan);
