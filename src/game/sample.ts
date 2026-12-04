import type { Game } from "./types";

// Placeholder content for exercising the viewer and notebook. The cast and
// the puzzle are stand-ins, not the real design.
export const sample: Game = {
  title: "Obra Sin (working title)",
  people: [
    { id: "wren", name: "Wren", blurb: "Holds the lease. Runs the house meetings." },
    { id: "ozzie", name: "Ozzie", blurb: "Keeps the sourdough starter. Never does dishes." },
    { id: "tamsin", name: "Tamsin", blurb: "Owns the cat, allegedly." },
    { id: "jules", name: "Jules", blurb: "Moved in last. Colour-codes the calendar." },
  ],
  fateVerbs: [
    { id: "dumped", template: "{subject} broke up with {object}", takesObject: true },
    { id: "moved-in-with", template: "{subject} moved in with {object}", takesObject: true },
    { id: "kept-lease", template: "{subject} kept the lease", takesObject: false },
    { id: "took-cat", template: "{subject} took the cat", takesObject: false },
  ],
  scenes: [
    {
      id: "house-meeting",
      title: "The House Meeting",
      trigger: "The whiteboard, wiped but not quite clean",
      when: "Sunday, three weeks before",
      rooms: [
        {
          id: "kitchen", name: "Kitchen", min: [0, 0], max: [5, 4], height: 2.6,
          openings: [{ wall: "e", from: 1.2, to: 2.3 }],
        },
        {
          id: "hall", name: "Hallway", min: [5, 1], max: [8, 2.5], height: 2.6,
          openings: [{ wall: "w", from: 1.2, to: 2.3 }],
        },
      ],
      vantages: [
        { id: "doorway", position: [4.6, 1.6, 1.75], lookAt: [1.5, 1.2, 2], links: ["table", "hall-end"] },
        { id: "table", position: [2.5, 1.6, 3.4], lookAt: [2.5, 1.4, 0], links: ["doorway"] },
        { id: "hall-end", position: [7.6, 1.6, 1.75], lookAt: [5, 1.4, 1.75], links: ["doorway"] },
      ],
      start: "doorway",
      figures: [
        { id: "f1", person: "wren", position: [1.2, 0, 0.6], facing: 135, appearance: "green cardigan", pose: "Pointing a marker at the whiteboard." },
        { id: "f2", person: "ozzie", position: [1.4, 0, 1.7], facing: 315, appearance: "flour-dusted apron", pose: "Arms crossed, looking at the sink." },
        { id: "f3", person: "tamsin", position: [1.0, 0, 3.2], facing: 90, appearance: "oversized band tee", pose: "Holding a cat that wants to leave." },
        { id: "f4", person: "jules", position: [6.3, 0, 2.1], facing: 270, appearance: "yellow raincoat", pose: "Stopped mid-step in the hall, phone in hand." },
      ],
      props: [
        {
          id: "whiteboard",
          label: "Whiteboard",
          position: [0.07, 1.5, 1.2],
          size: [0.05, 0.9, 1.4],
          inspect: "AGENDA: 1. Dishes (again). 2. Who is 'J + ?' on the calendar. 3. The cat.",
        },
        { id: "table", label: "Kitchen table", position: [2.6, 0.375, 2.2], size: [1.4, 0.75, 0.8] },
        {
          id: "sink",
          label: "Sink",
          position: [3.5, 0.45, 0.3],
          size: [1.2, 0.9, 0.6],
          inspect: "Four days of dishes. One jar labelled DO NOT WASH - STARTER.",
        },
      ],
    },
  ],
  fates: [
    { person: "wren", verb: "kept-lease" },
    { person: "ozzie", verb: "dumped", object: "tamsin" },
    { person: "tamsin", verb: "took-cat" },
    { person: "jules", verb: "moved-in-with", object: "ozzie" },
  ],
};
