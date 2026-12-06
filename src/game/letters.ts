// Schedule F: the replies that come back a week after the file is closed (src/ui/finale.ts shows them).
//
// The wording is the user's: chosen and edited by them from the letters handoff (handoff/out/gemini/3, revision 3).
// A word between asterisks is underlined by the writer (*supposed*). First names appear here for the first time in the
// game; each letter is signed in full so that it can be matched to the lease.

import type { Id } from "./types";

/** How a reply's paper looks: a class of the sheet (src/style.css, .f-letter.<paper>). */
export type Paper = "postcard" | "notepad" | "rota" | "lined" | "letterhead" | "sketch" | "headed";

/** One block of a reply: a paragraph, or a line someone signed (set to the right). */
export type Block = string | { sign: string } | { ps: string };

export interface Reply {
  id: string;
  /** The parties replying, as on the lease; none for a correspondent with no lease line. */
  from: Id[];
  /** A correspondent with no lease line: no statement was sent, so the letter is shown on its own. Read out, never printed. */
  unnamed?: string;
  /** The items the statement charged to this household. */
  items: Id[];
  /** Who answers for the pet, where the statement charges the pet's items to this household. */
  keeper?: Id;
  /** Who answers for the guest (the tenant who let him in), where the statement charges the guest's items here. */
  host?: Id;
  paper: Paper;
  /** What the sheet is, for a screen reader and the caption under it. */
  sheet: string;
  /** Printed at the head of the sheet, where the paper has a heading of its own. A line break is kept; words between carets are written in by hand. */
  heading?: string;
  text: Block[];
  /** A check enclosed with the reply, shown tucked under the sheet: drawn on the company named in `heading`. */
  check?: { date: string; payee: string; figures: string; words: string; memo: string };
}

export const SCHEDULE_F = {
  title: "Correspondence received",
  small:
    "Statements of deduction having been issued to the forwarding households entered on Schedule D, tenants retain a right of reply in writing to the independent inspector. Replies are filed below in the order and form received. No further assessment is required.",
};

export const REPLIES: Reply[] = [
  {
    id: "small-car",
    from: ["tamsin", "dev"],
    // The cat's two items are charged to its keeper's household.
    items: ["m3", "m5", "g2", "m6"],
    keeper: "tamsin",
    paper: "postcard",
    sheet: "A plain cream postcard, faintly dusted with flour",
    text: [
      "Dear Inspector,",
      "You can\u2019t dock Dev for dropping an empty jar when someone ate four years of his life in the night, and as for the flowerbed, it\u2019s a garden, you\u2019re *supposed* to move soil around. And charging me for Veto is absurd\u2014who puts a lit candle on a paper map in the dark, and if a cat goes through a screen door that\u2019s on the mesh.",
      "Margo came by with her key last night; Veto still doesn\u2019t get a vote.",
      { sign: "Tamsin Vale & Dev Raghunathan" },
    ],
  },
  {
    id: "camper",
    // Theo writes, so he is first.
    from: ["theo", "kemi"],
    items: ["g1", "m12"],
    paper: "notepad",
    sheet: "A sheet torn from a party-notes pad, a streak of dried clay across one corner",
    text: [
      "Dear Inspector,",
      "Fair point on the lamp. I get really carried away during game night. As for the glass, *you* try having a breakup while soaked and wearing my bathrobe.",
      "The camper\u2019s cramped, yet Kemi\u2019s pottery wheel fits inside the sliding door and we\u2019re done sneaking around.",
      { sign: "Theo Marchetti & Kemi Adeyemi" },
    ],
  },
  {
    id: "estate-car",
    from: ["johanne", "remi", "saoirse"],
    items: ["m13", "m10a", "m9"],
    paper: "rota",
    sheet: "The blank back of a hospital shift schedule, one date circled in red",
    text: [
      "Dear Inspector,",
      "None of our three deductions is fair. Saoirse had just come off a twelve-hour night shift when the drumming started at 7:05\u2014House Agreement 6 says no drums before nine. I only hit the gatepost because Jules tipped a wardrobe over behind my car. As for the shed door, if Remi could so easily take it off its hinges then it was already broken.",
      "Saoirse and I are unpacking between shifts, and Remi\u2019s happily knitting pink in the spare room.",
      { sign: "Johanne Brandt, Remi Adeyemi & Saoirse Quinn" },
    ],
  },
  {
    id: "binder",
    from: ["mei", "margo"],
    items: ["m7", "m8"],
    paper: "lined",
    sheet: "A lined sheet torn from the back of the house binder",
    text: [
      "Dear Inspector,",
      "I don\u2019t see how you can blame me for the wine on the carpet when Margo had me by the wrist and a phone in my face. And if dragging a mattress out of the big bedroom scraped the hall, that says more about the varnish than about Margo\u2014not to mention Bart dropping open stain.",
      "We have a sunny windowsill for my seedlings, Dev comes by with his key, and I\u2019m not giving Margo her cardigan back.",
      { sign: "Mei Zhao & Margo Okafor" },
    ],
  },
  {
    id: "truck",
    from: ["jules", "bart"],
    // The guest's two items are charged to the tenant who let him in. Their letter leaves those to his.
    items: ["m2", "m11", "m4", "m10"],
    host: "jules",
    paper: "letterhead",
    sheet: "Woodworks letterhead, a second name added by hand",
    heading: "LINDQVIST ^& Abernathy^\nWOODWORKS",
    text: [
      "Dear Inspector,",
      "Fair enough on the pantry frame\u2014take it out of my deposit, Bart only sawed it because I wouldn\u2019t let him open my wardrobe, and it was a very clean cut. On the side fence, though, the pergola was on fire, the fire truck couldn\u2019t get past, and the firefighter was waving. A fence is cheaper than a house.",
      "We painted \u201c& Abernathy\u201d on the truck this week. Pip\u2019s sweeping sawdust and wanted to write separately.",
      { sign: "Jules Abernathy & Bart Lindqvist" },
    ],
  },
  {
    id: "occupant",
    from: [],
    unnamed: "Unauthorized occupant",
    items: [],
    paper: "sketch",
    sheet: "A page torn from a sketchbook, smudged with flour and soot",
    text: [
      "Dear Inspector,",
      "Sorry about the counter and the pergola. I didn\u2019t know the griddle needed a board under it at three in the morning, and I honestly didn\u2019t know the bubbly stuff belonged to Dev\u2014I did make him fresh pancakes out of it, though. The card said light when she says yes, and Saoirse got me off the roof fine.",
      "If a gray sock turns up in the hall, could you send it care of Lindqvist & Abernathy Woodworks? I\u2019ve got a real bed now.",
      { sign: "Pip" },
    ],
  },
  {
    id: "lessor",
    from: ["ignacio"],
    items: ["m1", "m14"],
    paper: "headed",
    sheet: "Company letterhead, signed in the same hand as the lease",
    heading: "BACKBEAT PROPERTIES LLC",
    text: [
      "Dear Inspector,",
      "Thanks for Schedules A through E. On the front hall gouge, the company finds that a loose doormat and Jules\u2019s ridiculously heavy wardrobe were to blame, so I get my deposit back. And I\u2019m not about to dock myself for drilling our own brass plaque into the basement wall.",
      "Agreement 7 is moot now\u2014nobody left to break it\u2014and I can drum before nine.",
      "Check enclosed.",
      { sign: "Ignacio Beltr\u00e1n" },
      { sign: "Backbeat Properties LLC" },
    ],
    // The inspector is paid: the company's check, signed by its only remaining tenant.
    check: { date: "July 1, 2024", payee: "The Inspector", figures: "$1,800.00", words: "One thousand eight hundred and 00/100", memo: "Move-out inspection" },
  },
];
