export interface EventPoster {
  id: string;
  file: string;
  alt: string;
  width: number;
  height: number;
}

// Order here controls the timeline. Files are relative to public/events/.
export const eventPosters: EventPoster[] = [
  { id: "beyond-the-prompt", file: "./beyond-the-prompt-poster.png", alt: "Beyond the Prompt poster", width: 1600, height: 1600 },
  { id: "aerobuild", file: "./posters/aerobuild.jpeg", alt: "AeroBuild poster", width: 1600, height: 1600 },
  { id: "autopsy", file: "./posters/autopsy.jpeg", alt: "Autopsy poster", width: 1600, height: 1600 },
  { id: "arduino-101", file: "./posters/arduino-101.jpeg", alt: "Arduino 101 poster", width: 1600, height: 1600 },
  { id: "circuit-safari", file: "./posters/circuit-safari.jpeg", alt: "Circuit Safari poster", width: 1600, height: 1600 },
  { id: "cloud-in-space", file: "./posters/cloud-in-space.jpeg", alt: "Cloud in Space poster", width: 1600, height: 1600 },
  { id: "dataverse", file: "./posters/dataverse.jpeg", alt: "DataVerse poster", width: 1600, height: 1600 },
  { id: "life-beyond-earth", file: "./posters/life-beyond-earth.jpeg", alt: "Life Beyond Earth poster", width: 1600, height: 1600 },
  { id: "rfid-unlocked", file: "./posters/rfid-unlocked.jpeg", alt: "RFID Unlocked poster", width: 1600, height: 1600 },
  { id: "tech-for-her", file: "./posters/tech-for-her.jpeg", alt: "Tech for Her poster", width: 1600, height: 1600 },
  { id: "tracepoint", file: "./posters/tracepoint.jpeg", alt: "Tracepoint poster", width: 1600, height: 1600 },
  { id: "unseen", file: "./posters/unseen.jpeg", alt: "Unseen poster", width: 1600, height: 1600 },
  { id: "websprint", file: "./posters/websprint.jpeg", alt: "WebSprint poster", width: 1600, height: 1600 },
  { id: "what-ifs", file: "./posters/what-ifs.jpeg", alt: "What-Ifs poster", width: 1600, height: 1600 },
];
