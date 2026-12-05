import type { FaceExpression, FaceEyes } from "./types";

/** Moment-specific paint only. Missing entries retain legacy laugh/agape cues.
 * Eyes are head-local degrees: +x figure left, +y down; ahead respects the existing head turn.
 * Cat entries document coverage; the animal renderer intentionally ignores human marks. */
export const FACES: Readonly<Record<string, Readonly<Record<string, { face: FaceExpression; eyes: FaceEyes }>>>> = {
  "m1": {
    "rust": {
      "face": "straining",
      "eyes": "ahead"
    },
    "navy": {
      "face": "wincing",
      "eyes": [
        0,
        10
      ]
    },
    "yellow": {
      "face": "content",
      "eyes": "ahead"
    },
    "mustard": {
      "face": "content",
      "eyes": [
        -10,
        0
      ]
    },
    "teal": {
      "face": "content",
      "eyes": "ahead"
    },
    "pink": {
      "face": "content",
      "eyes": "ahead"
    },
    "olive": {
      "face": "content",
      "eyes": "ahead"
    },
    "stripes": {
      "face": "content",
      "eyes": "ahead"
    },
    "green": {
      "face": "content",
      "eyes": "ahead"
    },
    "violet": {
      "face": "content",
      "eyes": "ahead"
    },
    "red": {
      "face": "content",
      "eyes": "ahead"
    },
    "cat": {
      "face": "neutral",
      "eyes": "ahead"
    }
  },
  "m2": {
    "rust": {
      "face": "concentrating",
      "eyes": [
        0,
        15
      ]
    },
    "yellow": {
      "face": "straining",
      "eyes": [
        0,
        10
      ]
    },
    "grey": {
      "face": "asleep",
      "eyes": "ahead"
    }
  },
  "g1": {
    "olive": {
      "face": "laughing",
      "eyes": "ahead"
    },
    "pink": {
      "face": "content",
      "eyes": "ahead"
    },
    "stripes": {
      "face": "laughing",
      "eyes": "ahead"
    },
    "green": {
      "face": "content",
      "eyes": "ahead"
    },
    "mustard": {
      "face": "laughing",
      "eyes": "ahead"
    },
    "violet": {
      "face": "smug",
      "eyes": "ahead"
    },
    "yellow": {
      "face": "content",
      "eyes": "ahead"
    }
  },
  "g2": {
    "olive": {
      "face": "shocked",
      "eyes": [
        0,
        10
      ]
    },
    "pink": {
      "face": "concentrating",
      "eyes": [
        10,
        5
      ]
    },
    "stripes": {
      "face": "content",
      "eyes": "ahead"
    },
    "green": {
      "face": "shocked",
      "eyes": [
        0,
        10
      ]
    },
    "mustard": {
      "face": "worried",
      "eyes": [
        0,
        10
      ]
    },
    "violet": {
      "face": "shocked",
      "eyes": [
        0,
        10
      ]
    },
    "yellow": {
      "face": "worried",
      "eyes": [
        0,
        10
      ]
    },
    "sky": {
      "face": "content",
      "eyes": "ahead"
    },
    "cat": {
      "face": "neutral",
      "eyes": "ahead"
    }
  },
  "m3": {
    "mustard": {
      "face": "shocked",
      "eyes": [
        0,
        15
      ]
    },
    "teal": {
      "face": "concentrating",
      "eyes": [
        0,
        15
      ]
    },
    "cat": {
      "face": "neutral",
      "eyes": "ahead"
    }
  },
  "m4": {
    "grey": {
      "face": "concentrating",
      "eyes": [
        0,
        15
      ]
    },
    "yellow": {
      "face": "shocked",
      "eyes": "ahead"
    }
  },
  "m5": {
    "violet": {
      "face": "hurt",
      "eyes": [
        0,
        10
      ]
    },
    "mustard": {
      "face": "crying",
      "eyes": [
        0,
        10
      ]
    },
    "green": {
      "face": "shocked",
      "eyes": [
        0,
        10
      ]
    },
    "cat": {
      "face": "neutral",
      "eyes": "ahead"
    }
  },
  "m6": {
    "teal": {
      "face": "shocked",
      "eyes": [
        0,
        15
      ]
    },
    "navy": {
      "face": "worried",
      "eyes": "ahead"
    },
    "cat": {
      "face": "neutral",
      "eyes": "ahead"
    },
    "rust": {
      "face": "concentrating",
      "eyes": [
        0,
        15
      ]
    },
    "yellow": {
      "face": "concentrating",
      "eyes": [
        0,
        15
      ]
    }
  },
  "m7": {
    "teal": {
      "face": "hurt",
      "eyes": [
        0,
        10
      ]
    },
    "green": {
      "face": "shocked",
      "eyes": [
        0,
        10
      ]
    },
    "mustard": {
      "face": "hurt",
      "eyes": [
        0,
        15
      ]
    },
    "rust": {
      "face": "laughing",
      "eyes": "ahead"
    },
    "yellow": {
      "face": "laughing",
      "eyes": "ahead"
    }
  },
  "m8": {
    "teal": {
      "face": "cold",
      "eyes": "ahead"
    },
    "green": {
      "face": "hurt",
      "eyes": "ahead"
    },
    "rust": {
      "face": "shocked",
      "eyes": "ahead"
    },
    "mustard": {
      "face": "cold",
      "eyes": "ahead"
    },
    "yellow": {
      "face": "worried",
      "eyes": [
        0,
        15
      ]
    },
    "pink": {
      "face": "concentrating",
      "eyes": [
        0,
        10
      ]
    },
    "violet": {
      "face": "worried",
      "eyes": "ahead"
    },
    "navy": {
      "face": "worried",
      "eyes": "ahead"
    },
    "red": {
      "face": "cold",
      "eyes": "ahead"
    }
  },
  "m9": {
    "red": {
      "face": "furious",
      "eyes": [
        0,
        10
      ]
    },
    "violet": {
      "face": "furious",
      "eyes": "ahead"
    },
    "navy": {
      "face": "oblivious",
      "eyes": "ahead"
    }
  },
  "m10": {
    "rust": {
      "face": "laughing",
      "eyes": "ahead"
    },
    "teal": {
      "face": "worried",
      "eyes": "ahead"
    },
    "green": {
      "face": "worried",
      "eyes": "ahead"
    },
    "yellow": {
      "face": "worried",
      "eyes": "ahead"
    },
    "pink": {
      "face": "shocked",
      "eyes": "ahead"
    },
    "mustard": {
      "face": "shocked",
      "eyes": "ahead"
    },
    "violet": {
      "face": "worried",
      "eyes": "ahead"
    },
    "sky": {
      "face": "worried",
      "eyes": "ahead"
    },
    "red": {
      "face": "shocked",
      "eyes": "ahead"
    },
    "navy": {
      "face": "worried",
      "eyes": "ahead"
    },
    "grey": {
      "face": "shocked",
      "eyes": "ahead"
    }
  },
  "m10a": {
    "pink": {
      "face": "furious",
      "eyes": "ahead"
    },
    "sky": {
      "face": "hurt",
      "eyes": "ahead"
    },
    "stripes": {
      "face": "guilty",
      "eyes": [
        -15,
        10
      ]
    },
    "olive": {
      "face": "guilty",
      "eyes": [
        15,
        10
      ]
    }
  },
  "m11": {
    "yellow": {
      "face": "concentrating",
      "eyes": "ahead"
    },
    "rust": {
      "face": "straining",
      "eyes": [
        0,
        10
      ]
    },
    "stripes": {
      "face": "worried",
      "eyes": "ahead"
    },
    "olive": {
      "face": "worried",
      "eyes": "ahead"
    },
    "pink": {
      "face": "hurt",
      "eyes": "ahead"
    },
    "mustard": {
      "face": "worried",
      "eyes": "ahead"
    },
    "violet": {
      "face": "worried",
      "eyes": "ahead"
    },
    "sky": {
      "face": "worried",
      "eyes": "ahead"
    },
    "teal": {
      "face": "worried",
      "eyes": "ahead"
    },
    "green": {
      "face": "worried",
      "eyes": "ahead"
    },
    "red": {
      "face": "concentrating",
      "eyes": [
        0,
        10
      ]
    },
    "grey": {
      "face": "crying",
      "eyes": [
        0,
        10
      ]
    },
    "charcoal": {
      "face": "concentrating",
      "eyes": [
        0,
        10
      ]
    },
    "navy": {
      "face": "worried",
      "eyes": [
        0,
        10
      ]
    }
  },
  "m12": {
    "stripes": {
      "face": "hurt",
      "eyes": "ahead"
    },
    "olive": {
      "face": "pleading",
      "eyes": "ahead"
    },
    "pink": {
      "face": "cold",
      "eyes": [
        0,
        10
      ]
    },
    "sky": {
      "face": "hurt",
      "eyes": "ahead"
    },
    "rust": {
      "face": "straining",
      "eyes": [
        0,
        10
      ]
    },
    "grey": {
      "face": "pleading",
      "eyes": "ahead"
    },
    "mustard": {
      "face": "hurt",
      "eyes": [
        0,
        10
      ]
    },
    "yellow": {
      "face": "worried",
      "eyes": [
        0,
        10
      ]
    },
    "teal": {
      "face": "hurt",
      "eyes": "ahead"
    },
    "green": {
      "face": "worried",
      "eyes": "ahead"
    },
    "violet": {
      "face": "worried",
      "eyes": "ahead"
    },
    "red": {
      "face": "worried",
      "eyes": "ahead"
    },
    "navy": {
      "face": "worried",
      "eyes": [
        0,
        10
      ]
    }
  },
  "m13": {
    "sky": {
      "face": "neutral",
      "eyes": "ahead"
    },
    "yellow": {
      "face": "shocked",
      "eyes": [
        0,
        10
      ]
    },
    "mustard": {
      "face": "content",
      "eyes": [
        0,
        10
      ]
    },
    "violet": {
      "face": "content",
      "eyes": "ahead"
    },
    "teal": {
      "face": "content",
      "eyes": [
        0,
        10
      ]
    },
    "green": {
      "face": "content",
      "eyes": "ahead"
    },
    "rust": {
      "face": "worried",
      "eyes": [
        0,
        10
      ]
    },
    "stripes": {
      "face": "content",
      "eyes": "ahead"
    },
    "olive": {
      "face": "content",
      "eyes": "ahead"
    },
    "pink": {
      "face": "concentrating",
      "eyes": [
        0,
        15
      ]
    },
    "navy": {
      "face": "content",
      "eyes": "ahead"
    },
    "grey": {
      "face": "worried",
      "eyes": "ahead"
    },
    "cat": {
      "face": "neutral",
      "eyes": "ahead"
    }
  },
  "m14": {
    "navy": {
      "face": "concentrating",
      "eyes": [
        0,
        10
      ]
    }
  }
};

