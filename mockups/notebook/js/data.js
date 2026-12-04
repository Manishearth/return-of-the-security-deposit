/* Mock data shaped like the real game (docs/design.md). Classic script: no modules, so it also opens from file://. */
(function () {
  "use strict";

  // Lease order. `line` is all the player ever reads; `id` is internal.
  const people = [
    { id: "okafor", line: "M. Okafor", short: "Okafor", day: 1 },
    { id: "lindqvist", line: "B. Lindqvist", short: "Lindqvist", day: 1 },
    { id: "raghunathan", line: "D. Raghunathan", short: "Raghunathan", day: 3 },
    { id: "kadeyemi", line: "K. Adeyemi", short: "K. Adeyemi", day: 4 },
    { id: "radeyemi", line: "R. Adeyemi", short: "R. Adeyemi", day: 4 },
    { id: "vale", line: "T. Vale", short: "Vale", day: 6 },
    { id: "beltran", line: "I. Beltrán", short: "Beltrán", day: 7 },
    { id: "marchetti", line: "T. Marchetti", short: "Marchetti", day: 8 },
    { id: "quinn", line: "S. Quinn", short: "Quinn", day: 9 },
    { id: "brandt", line: "J. Brandt", short: "Brandt", day: 10 },
    { id: "zhao", line: "M. Zhao", short: "Zhao", day: 11 },
    { id: "abernathy", line: "J. Abernathy", short: "Abernathy", day: 12 },
  ];

  // Faces carry no name. `person` is hidden truth used only for checking answers.
  // look: which placeholder sketch to draw (see faces.js).
  const faces = [
    { id: "f1", person: "abernathy", look: "curls", colour: "#e9b824", skin: "#c48d5f" },
    { id: "f2", person: "okafor", look: "headwrap", colour: "#1f6f6b", skin: "#6a3f27" },
    { id: "f3", person: "lindqvist", look: "beard", colour: "#b4532a", skin: "#e7b48f" },
    { id: "f4", person: "beltran", look: "shaggy", colour: "#24345e", skin: "#c38657" },
    { id: "f5", person: "raghunathan", look: "topbun", colour: "#d19a1e", skin: "#9c6440" },
    { id: "f6", person: "quinn", look: "braid", colour: "#c8352b", skin: "#f1cdb0" },
    { id: "f7", person: "radeyemi", look: "cap", colour: "#e48aa6", skin: "#70412a" },
    { id: "f8", person: "vale", look: "buzz", colour: "#6f4a9e", skin: "#efc5a5" },
    { id: "f9", person: "zhao", look: "bob", colour: "#3f8a3a", skin: "#efcba2" },
    { id: "f10", person: "marchetti", look: "long", colour: "#6f7330", skin: "#e8bf98" },
    { id: "f11", person: "kadeyemi", look: "afro", colour: "stripes", skin: "#5b3420" },
    { id: "f12", person: "brandt", look: "pilot", colour: "#7fb6dc", skin: "#f2d3b8" },
    { id: "f13", person: null, look: "pip", colour: "#8d8a86", skin: "#c48d5f" },
    { id: "f14", person: null, look: "cat", colour: "#1c1a18", skin: "#1c1a18", cat: true },
  ];

  const P = (...ids) => ids;
  const ALL = people.map((p) => p.id);
  const but = (...out) => ALL.filter((id) => !out.includes(id));

  // Chapters as printed on the checklist: a date only, no titles.
  const chapters = [
    { n: 1, label: "Incident 1", date: "12 Mar", items: [
      { id: "1", item: "Gouge, front hall wall", cause: "beltran", present: but("brandt"), extra: ["cat"] },
      { id: "2", item: "Door frame sawn, pantry room", cause: "lindqvist", present: P("lindqvist", "abernathy") },
    ] },
    { n: 2, label: "Incident 2", date: "26 Mar", items: [
      { id: "G1", item: "Ceiling light pulled down, dining room", cause: "marchetti", present: P("marchetti", "radeyemi", "kadeyemi", "vale", "raghunathan", "abernathy", "zhao") },
      { id: "G2", item: "Burn, dining table", cause: "pet", present: P("marchetti", "radeyemi", "kadeyemi", "vale", "raghunathan", "abernathy", "zhao", "brandt"), extra: ["cat"] },
    ] },
    { n: 3, label: "Incident 3", date: "2 Apr", items: [
      { id: "3", item: "Cracked floor tile, kitchen", cause: "raghunathan", present: P("raghunathan", "okafor"), extra: ["cat"] },
      { id: "4", item: "Scorched counter, kitchen", cause: "guest", present: P("abernathy"), extra: ["pip"] },
      { id: "5", item: "Flowerbed dug up, garden", cause: "vale", present: P("raghunathan", "vale", "zhao") },
    ] },
    { n: 4, label: "Incident 4", date: "9 to 23 Apr", items: [
      { id: "6", item: "Torn screen, back door", cause: "pet", present: P("okafor", "beltran"), extra: ["cat"] },
      { id: "7", item: "Wine stain, living room carpet", cause: "zhao", present: P("okafor", "raghunathan", "zhao", "lindqvist", "abernathy") },
      { id: "8", item: "Drag marks, upstairs hall floor", cause: "okafor", present: P("okafor", "zhao", "lindqvist", "raghunathan", "abernathy", "radeyemi", "vale", "quinn", "beltran") },
      { id: "9", item: "Basement door off its hinges", cause: "quinn", present: P("quinn", "vale", "beltran") },
    ] },
    { n: 5, label: "Incident 5", date: "30 Apr", items: [
      { id: "10", item: "Pergola burnt", cause: "guest", present: ALL, extra: ["pip"] },
      { id: "10a", item: "Shed door off its hinges", cause: "radeyemi", present: P("radeyemi", "kadeyemi", "marchetti", "brandt") },
      { id: "11", item: "Side fence flattened", cause: "abernathy", present: ALL, extra: ["pip"] },
      { id: "12", item: "Cracked pane, dining room door", cause: "kadeyemi", present: ALL, extra: ["pip"] },
    ] },
    { n: 6, label: "Incident 6", date: "14 May", items: [
      { id: "13", item: "Wardrobe abandoned, front lawn", cause: "abernathy", present: but("quinn"), extra: ["pip", "cat"] },
    ] },
    { n: 7, label: "Epilogue", date: "undated", epilogue: true, items: [
      { id: "14", item: "Drill holes, basement wall", cause: "beltran", present: P("beltran") },
    ] },
  ];

  const otherCauses = [
    { id: "pet", label: "Pet" },
    { id: "guest", label: "Guest or unauthorised occupant" },
    { id: "wear", label: "Fair wear and tear" },
  ];

  // Schedule C-2, the fixed list of ways a relationship ends.
  const methods = [
    "returned their belongings in a box",
    "dragged the mattress out",
    "handed back something the other had made",
    "put their things in a bin bag",
    "kicked a door in",
    "took off the ring",
    "gave away a gift meant for them",
    "changed the locks",
    "left a note",
    "moved out without a word",
  ];

  const kinds = [
    { id: "married", label: "Married", note: "double line" },
    { id: "partners", label: "Partners, declared to the house", note: "single line" },
    { id: "undeclared", label: "Undeclared", note: "dotted line" },
  ];
  const noneKind = { id: "none", label: "No such relationship", note: "struck through" };

  // Truth. status is "continuing" or "ended:<who>"; how is a 1-based method number.
  const truthRows = [
    { a: "okafor", b: "lindqvist", kind: "married", status: "ended:okafor", how: 2 },
    { a: "okafor", b: "raghunathan", kind: "partners", status: "continuing" },
    { a: "lindqvist", b: "zhao", kind: "partners", status: "ended:zhao", how: 3 },
    { a: "raghunathan", b: "vale", kind: "partners", status: "continuing" },
    { a: "raghunathan", b: "abernathy", kind: "partners", status: "ended:raghunathan", how: 1 },
    { a: "vale", b: "beltran", kind: "partners", status: "ended:vale", how: 4 },
    { a: "beltran", b: "quinn", kind: "partners", status: "ended:quinn", how: 5 },
    { a: "quinn", b: "brandt", kind: "partners", status: "continuing" },
    { a: "brandt", b: "kadeyemi", kind: "partners", status: "ended:brandt", how: 3 },
    { a: "kadeyemi", b: "radeyemi", kind: "married", status: "ended:radeyemi", how: 6 },
    { a: "radeyemi", b: "marchetti", kind: "partners", status: "ended:radeyemi", how: 7 },
    { a: "kadeyemi", b: "marchetti", kind: "undeclared", status: "continuing" },
    { a: "okafor", b: "zhao", kind: "partners", status: "continuing" },
    { a: "lindqvist", b: "abernathy", kind: "none", pre: true },
  ];

  const households = [
    ["okafor", "zhao"],
    ["lindqvist", "abernathy"],
    ["raghunathan", "vale"],
    ["brandt", "radeyemi", "quinn"],
    ["kadeyemi", "marchetti"],
    ["beltran"],
  ];

  const closing = [
    { id: "q1", text: "Lessor or lessor's agent resident at the property", count: 1, answer: ["beltran"] },
    { id: "q2", text: "Unauthorised occupant admitted by", count: 1, answer: ["abernathy"] },
    { id: "q3", text: "Tenants in breach of house agreement 7", count: 2, answer: ["vale", "quinn"] },
  ];

  // A mid-game save: chapters 1 to 3 seen, some answers pencilled, some already stamped.
  function initialState() {
    return {
      seen: ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "f10", "f11", "f13", "f14"],
      recent: ["f5", "f9", "f8", "f13"],
      hand: null,
      lease: { abernathy: "f1", quinn: "f6", okafor: "f2", raghunathan: "f5", vale: "f9" },
      damage: { "1": "beltran", "2": "lindqvist", G1: "marchetti", "3": "okafor", "4": "guest", "5": "vale" },
      viewed: ["1", "2", "G1", "G2", "3", "4", "5", "6"],
      current: "6",
      rows: [
        { id: 1, a: "okafor", b: "lindqvist", kind: "married", status: "ended:okafor", how: 2 },
        { id: 2, a: "okafor", b: "raghunathan", kind: "partners", status: "continuing" },
        { id: 3, a: "raghunathan", b: "abernathy", kind: "partners", status: "ended:abernathy", how: 1 },
        { id: 4, a: "vale", b: "beltran", kind: "partners", status: null },
        { id: 5, a: "kadeyemi", b: "radeyemi", kind: null, status: null },
        { id: "P", a: "lindqvist", b: "abernathy", kind: null, status: null, pre: true },
      ],
      nextRow: 6,
      house: { okafor: "A", zhao: "A", lindqvist: "B" },
      closing: { q1: [], q2: [], q3: [] },
      // Pre-stamped in this save (lease batch of three; chapter 1 checks itself on load).
      confirmed: ["lease:abernathy", "lease:quinn", "lease:okafor"],
    };
  }

  window.NB_DATA = { people, faces, chapters, otherCauses, methods, kinds, noneKind, truthRows, households, closing, initialState };
})();
