import type { Face } from "../game/types";
import { drawnHead, headCrop } from "./cast";
import { drawCutout } from "./cutout";

const sketches = new Map<string, string>();
/** Procedural cutouts are drawn at this many pixels per metre (see cutout.ts). */
const CODE_PPM = 240;

/**
 * An uncaptioned head-and-shoulders likeness for the notebook, every face at
 * one scale. The drawn front view where there is one; the procedural cutout
 * while it loads (not kept, so the drawing replaces it on the next render)
 * and for faces with no sheet.
 */
export function sketch(face: Face): string {
  const kept = sketches.get(face.id);
  if (kept) return kept;
  const out = document.createElement("canvas");
  out.width = 96;
  out.height = 116;
  if (drawnHead(face, out)) {
    const url = out.toDataURL();
    sketches.set(face.id, url);
    return url;
  }
  const card = drawCutout(face, "front");
  headCrop(card, CODE_PPM, out);
  return out.toDataURL();
}
