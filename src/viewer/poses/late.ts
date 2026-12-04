import { KNIT, WHEEL, type PoseTable } from "./model";

/** Moments m10 to m14. */
export const LATE: PoseTable = {
  m13: {
    sky: { arms: [WHEEL, WHEEL] },
    yellow: { lean: 8, head: -8 },
    violet: { lean: 10, head: -6, yaw: -10 },
    mustard: { head: -6 },
    teal: { head: -8 },
    green: { head: 8 },
    pink: { head: -12, arms: [KNIT, KNIT] },
    stripes: { head: -4 },
    olive: { head: 4 },
  },
};
