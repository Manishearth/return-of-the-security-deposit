// Schedule F: the replies that come back a week after the file is closed (src/ui/finale.ts shows them).
//
// PLACEHOLDER WORDING. Every letter below is a first draft from the letters handoff (handoff/out/gemini/3, draft A of
// each), put in so the screen can be built. The wording is the user's to choose and edit: nothing here is final.

import type { Id } from "./types";

/** How a reply's paper looks: a class of the sheet (src/style.css, .f-letter.<paper>). */
export type Paper = "postcard" | "notepad" | "rota" | "lined" | "estimate" | "sketch" | "headed";

/** One block of a reply: a paragraph, or a line someone signed (set to the right). */
export type Block = string | { sign: string } | { ps: string };

export interface Reply {
  id: string;
  /** The parties replying, as on the lease; none for a correspondent with no lease line. */
  from: Id[];
  /** Printed where a correspondent has no lease name. */
  unnamed?: string;
  /** The items the statement charged to this household. */
  items: Id[];
  paper: Paper;
  /** What the sheet is, for a screen reader and the caption under it. */
  sheet: string;
  /** Printed at the head of the sheet, where the paper has a heading of its own. */
  heading?: string;
  text: Block[];
}

export const SCHEDULE_F = {
  title: "Correspondence received",
  small:
    "Statements of deduction having been issued to the forwarding households entered on Schedule D, tenants retain a right of reply in writing to the independent inspector. Replies are filed below in the order and form received. No further assessment is required.",
};

export const REPLIES: Reply[] = [
  {
    id: "small-car",
    from: ["dev", "tamsin"],
    items: ["m3", "m5"],
    paper: "postcard",
    sheet: "A plain cream postcard, faintly dusted with flour",
    text: [
      "Dear Inspector,",
      "At 6:40 a.m. on 1 May I found a four-year-old starter scraped to the glass, with floury paw prints across the counter. Anyone would drop the jar. The kitchen tile was loose already.",
      "A new starter travelled belted in the back seat, and M. Okafor already has a spare key.",
      { sign: "D. Raghunathan" },
      { ps: "P.S. One jar-width near the tomatoes is a burial, not landscaping. I held the umbrella over him, not myself. The cat rides beside it now." },
      { sign: "T. Vale" },
    ],
  },
  {
    id: "camper",
    from: ["kemi", "fitz"],
    items: ["g1", "m12"],
    paper: "notepad",
    sheet: "A sheet torn from a party-notes pad, a streak of dried clay across one corner",
    text: [
      "Dear Inspector,",
      "On 26 April a ceiling pendant hung so low over the dining table that any natural storytelling gesture caught the flex; the plaster round the rose was barely holding to the lath. On 28 May, K. Adeyemi stepped back while soaked, in borrowed sleeves, and met a glazed door swung open with no stop.",
      "We have parked somewhere quiet. Both the wheel and the screen travel well.",
      { sign: "T. Marchetti" },
      "No more Thursdays in a shed.",
      { sign: "K. Adeyemi" },
    ],
  },
  {
    id: "estate-car",
    from: ["hanne", "remi", "saoirse"],
    items: ["m13", "m10a", "m9"],
    paper: "rota",
    sheet: "The blank back of a hospital shift rota, one date ringed in red",
    text: [
      "Nobody reverses safely when a wardrobe drops off a truck behind you. That belongs to J. Abernathy.",
      { sign: "J. Brandt" },
      "The pergola was burning. Somebody had to open the shed, and its hinges gave in my hands.",
      { sign: "R. Adeyemi" },
      "Drums at 7:05 a.m. after twelve hours on nights. See House Agreement 6.",
      { sign: "S. Quinn, RN" },
      "Our photo strip is on the fridge; S. Quinn is off nights tomorrow, and R. Adeyemi has cast on in pink.",
      { sign: "J. Brandt" },
    ],
  },
  {
    id: "binder",
    from: ["margo", "wen"],
    items: ["m7", "m8"],
    paper: "lined",
    sheet: "A lined sheet torn from the back of the house binder",
    text: [
      "Sir,",
      "Half that mattress was mine, and the upstairs boards were worn; B. Lindqvist stood at the stairs with dropped wood stain and never lifted an end. As for the living room carpet: M. Zhao was startled by a photograph.",
      "There is window space here for seedlings, and D. Raghunathan has a key. My notice still wants a signature.",
      { sign: "M. Okafor" },
      "You were holding my left wrist when the glass tipped. Your cardigan keeps me warm, though.",
      { sign: "M. Zhao" },
    ],
  },
  {
    id: "truck",
    from: ["bart", "jules"],
    items: ["m2", "m11"],
    paper: "estimate",
    sheet: "A joinery estimate slip, a second name added by hand in the heading",
    heading: "LINDQVIST & ABERNATHY JOINERY · ESTIMATE",
    text: [
      "Dear Inspector,",
      "The pantry head was cut square and plumb because J. Abernathy could not open the wardrobe doors, on account of how it was packed. Measuring a staircase keeps us busy now. The arch came with me; I have not taken the ring off yet.",
      { sign: "B. Lindqvist" },
      "The fire engine could not get past, and somebody shouted shift it. Reverse is very near first on that truck. Our third passenger says he is writing separately.",
      { sign: "Jules Abernathy" },
    ],
  },
  {
    id: "occupant",
    from: [],
    unnamed: "Unauthorised occupant",
    items: [],
    paper: "sketch",
    sheet: "A page torn from a sketchbook, smudged with flour and soot",
    text: [
      "Dear Inspector,",
      "Everyone else got an envelope except me. First: that jar only had a mushroom sticker, not a name (see House Agreement 3) and I brought him pancakes in a foil blanket afterwards. Second: the card literally said LIGHT WHEN SHE SAYS YES. From the roof ridge, she looked like she was saying yes.",
      "I am with Jules and B. Lindqvist now, and I do not sleep in a wardrobe any more.",
      { sign: "Your unauthorised occupant" },
    ],
  },
  {
    id: "lessor",
    from: ["nacho"],
    items: ["m1", "m14"],
    paper: "headed",
    sheet: "Company headed paper, signed in the same hand as the lease",
    heading: "BACKBEAT PROPERTIES LTD",
    text: [
      "Re: 12 Halfpenny Lane. I. Beltrán, and inspection fee.",
      "As tenant, I dispute the deduction for the front hall gouge: an unanchored doormat was a house hazard, and B. Lindqvist pulled at the front end. As lessor, Backbeat Properties Ltd upholds the appeal in full.",
      "The four basement drill holes hold our registered-office brass plate and constitute an improvement.",
      "Please find enclosed your fee, less removal of seventeen manila tags. I enjoy the quiet.",
      { sign: "Backbeat Properties Ltd" },
    ],
  },
];
