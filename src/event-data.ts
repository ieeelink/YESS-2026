import program from "./data/events.generated.json";
import type { ProgramEvent } from "./venues/event-types.ts";

export type YessEvent = {
  slug: string;
  title: string;
  poster: string;
  kicker: string;
  subtitle: string;
  description: string;
  organizer: string;
  sourceName: string;
  program?: ProgramEvent;
  speaker?: string;
  role?: string;
};

// Presentation assets already published by the site. Membership comes from the workbook.
const eventPresentations: YessEvent[] = [
  {
    slug: "beyond-the-prompt", sourceName: "Prompt Beyond : SkillFi", title: "Beyond the Prompt", poster: "./beyond-the-prompt-poster.png",
    kicker: "A SkillFi startup initiative", subtitle: "From prompts to possibilities, it’s time to turn your ideas into reality.",
    description: "Go beyond prompting and explore the possibilities of AI. Discover how to transform your ideas into real-world creations.",
    organizer: "IEEE YESS’26 · SkillFi", speaker: "M. Soorya Narayan", role: "Founder & CEO, SkillFi"
  },
  {
    slug: "aerobuild", sourceName: "Aerobuild: Glider Challenge", title: "AeroBuild", poster: "./posters/aerobuild.jpeg",
    kicker: "The Glider Challenge · SLT initiative", subtitle: "The sky is not the limit when imagination takes flight.",
    description: "Put your engineering skills to the test and experience the thrill of designing and building gliders.",
    organizer: "IEEE Aerospace and Electronic Systems Society"
  },
  {
    slug: "autopsy", sourceName: "Circuit Autopsy", title: "Autopsy", poster: "./posters/autopsy.jpeg",
    kicker: "Hardware Teardown & Reverse Engineering", subtitle: "Ever wondered what lies beneath the surface of the technology we use every day?",
    description: "Explore the inner workings of electronic devices, uncover the technology behind them, and experience hardware from a whole new perspective.",
    organizer: "IEEE Student Branch, Lourdes Matha College of Science and Technology"
  },
  {
    slug: "arduino-101", sourceName: "Arduino IOI", title: "Arduino 101", poster: "./posters/arduino-101.jpeg",
    kicker: "Hands-on Arduino Workshop", subtitle: "Curious about Arduino? Let’s get building!",
    description: "Explore microcontrollers, electronics, and hands-on innovation with speakers Nihal M and Ashik M.",
    organizer: "IEEE Student Branch, College of Engineering Munnar", speaker: "Nihal M · Ashik M", role: "Workshop speakers"
  },
  {
    slug: "circuit-safari", sourceName: "Circuit Safari", title: "Circuit Safari", poster: "./posters/circuit-safari.jpeg",
    kicker: "Collaborative Circuits and Morse Adventure", subtitle: "Decode. Wire. Win.",
    description: "Gear up for an exciting blend of circuit-based challenges, collaboration, and Morse code adventures. Put your technical skills and problem-solving abilities to the test.",
    organizer: "IEEE Student Branch RSET · IEEE Student Branch NCERC"
  },
  {
    slug: "cloud-in-space", sourceName: "Cloud in Space: Workshop", title: "Cloud in Space", poster: "./posters/cloud-in-space.jpeg",
    kicker: "Data Centres Beyond Earth · SLT initiative", subtitle: "The future of space exploration may begin beyond the skies we know.",
    description: "Explore the possibilities of taking cloud infrastructure beyond Earth.",
    organizer: "IEEE Aerospace and Electronic Systems Society"
  },
  {
    slug: "dataverse", sourceName: "Dataverse : Data and AI", title: "DataVerse", poster: "./posters/dataverse.jpeg",
    kicker: "Innovate Through AI", subtitle: "Step into the world of data science and AI.",
    description: "Discover the possibilities of data science and AI, and gain insights into the technologies shaping our future.",
    organizer: "IEEE Student Branch JCMCSIT", speaker: "Gaius G D’Cruz", role: "Senior Engineer (Data & AI), QBurst"
  },
  {
    slug: "life-beyond-earth", sourceName: "Life Beyond Earth: Debate", title: "Life Beyond Earth", poster: "./posters/life-beyond-earth.jpeg",
    kicker: "The Great Space Debate · SLT initiative", subtitle: "Sometimes, the biggest questions begin with looking beyond our own world.",
    description: "Explore one of humanity’s greatest questions: are we alone in the universe?",
    organizer: "IEEE Aerospace and Electronic Systems Society"
  },
  {
    slug: "rfid-unlocked", sourceName: "RFID : Workshop", title: "RFID Unlocked", poster: "./posters/rfid-unlocked.jpeg",
    kicker: "Discovering the World of RFID", subtitle: "Ready to unlock the world of wireless technology?",
    description: "Explore the fascinating world of Radio Frequency Identification (RFID) and discover how signals connect our world.",
    organizer: "IEEE RFID Kerala"
  },
  {
    slug: "tech-for-her", sourceName: "Tech for Her", title: "Tech for Her", poster: "./posters/tech-for-her.jpeg",
    kicker: "Innovation Showcase", subtitle: "Technology has the power to inspire change and create possibilities.",
    description: "Explore innovative ideas, discover impactful solutions, and celebrate technology that empowers.",
    organizer: "IEEE WIE Affinity Group, Kerala Section"
  },
  {
    slug: "tracepoint", sourceName: "Tracepoint: OSINT workshop and digital footprint investigation", title: "Tracepoint", poster: "./posters/tracepoint.jpeg",
    kicker: "OSINT and Digital Footprint Investigation", subtitle: "Reveal the unseen.",
    description: "Discover how digital traces can uncover hidden information and learn more about the fascinating world of digital investigations.",
    organizer: "IEEE Student Branch STCET", speaker: "Ms. Jinta Johnson", role: "Assistant Professor, STCET"
  },
  {
    slug: "unseen", sourceName: "Unseen", title: "Unseen", poster: "./posters/unseen.jpeg",
    kicker: "A perspective challenge", subtitle: "The problem isn’t always what you see.",
    description: "Challenge your perspective, sharpen your observation skills, and discover what often goes unnoticed.",
    organizer: "IEEE Student Branch Viswajyothi"
  },
  {
    slug: "websprint", sourceName: "Websprint", title: "WebSprint", poster: "./posters/websprint.jpeg",
    kicker: "Innovating the Digital Canvas", subtitle: "Think it. Design it. Build it.",
    description: "Step into the world of web development, bring your ideas to life, and explore the possibilities of the digital space.",
    organizer: "IEEE Student Branch LBSITW"
  },
  {
    slug: "what-ifs", sourceName: "What IFS", title: "What-Ifs", poster: "./posters/what-ifs.jpeg",
    kicker: "Imaginative Innovative Challenge", subtitle: "What if? It’s time to put it to the test!",
    description: "Calling all curious minds to think beyond boundaries, challenge possibilities, and turn imaginative questions into innovative ideas.",
    organizer: "IEEE WIE Affinity Group, Kerala Section"
  }
];

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g,"");
export const yessEvents: YessEvent[] = eventPresentations.flatMap(presentation => {
  const event = (program as ProgramEvent[]).find(e => normalize(e.name) === normalize(presentation.sourceName));
  return event?.posterReleased ? [{ ...presentation, program:event }] : [];
});
export const eventBySlug = (slug: string) => yessEvents.find(event => event.slug === slug);
