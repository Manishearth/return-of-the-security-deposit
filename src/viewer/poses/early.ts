import { FLUNG, KNIT, TABLE, type PoseTable } from "./model";

/** Moments m1 to m4 and the two game nights. */
export const EARLY: PoseTable = {
  g1: {
    // On his chair, knees bent, both arms flung up and out (the left is the arm reaching for the lamp in the data).
    olive: { knees: 14, head: 18, arms: [FLUNG, FLUNG] },
    pink: { head: 10, arms: [KNIT, KNIT] },
    stripes: { head: 28, arms: [TABLE, TABLE] },
    violet: { head: 28, arms: [TABLE, TABLE] },
    mustard: { head: 28, arms: [TABLE, TABLE] },
    yellow: { head: 28, arms: [TABLE, TABLE] },
    green: { head: 28, arms: [TABLE, TABLE] },
  },
};
