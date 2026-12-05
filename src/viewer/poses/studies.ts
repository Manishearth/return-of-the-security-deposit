import type { Face, Figure } from '../../game/types';
import { BUILDS, FALLBACK, joints, toWorld, v3, legScale, heft, hipX } from '../skeleton';
import { FLUNG, HANG, type Pose } from './model';

/** Component studies for the spine/feet studio; not the final ten-attitude library. */
export const BODY_STUDIES = ['recoil', 'laugh', 'slump', 'strain', 'crane', 'cower', 'kneel', 'crouch', 'lunge', 'step', 'tiptoe', 'run', 'sit'] as const;
export type BodyStudy = typeof BODY_STUDIES[number];
export function bodyStudy(name: BodyStudy, figure: Figure, face: Face): Pose {
  const b = BUILDS[face.id] ?? FALLBACK, H = face.height - b.top, s = H / 1.6;
  const x = b.hw * .85;
  const leg = (H * .49 - .07) / 2;
  const seat = leg + .0675 - .27 * (H / 6) * b.bulk * legScale(figure.dress ?? face.cues) * (1 + .15 * heft(b));
  const seatedFeet: Pose['feet'] = [{ at: [hipX(b), 0, leg - .05] }, { at: [-hipX(b), 0, leg - .05] }];
  const p: Pose = { kind: 'stand', lean: 0, head: 0, yaw: 0, knees: 6, arms: [HANG, HANG], reach: [null, null],
    spine: [{}, {}], feet: [{ at: [x, 0, 0] }, { at: [-x, 0, 0] }] };
  switch (name) {
    case 'recoil': Object.assign(p, { lean: -6, spine: [{ bend: -5 }, { bend: -18 }], knees: 40,
      hipShift: [0, -.04 * s], shoulders: [.04 * s, .04 * s], head: 12,
      arms: [{ fwd: 75, out: 40, elbow: 65 }, { fwd: 75, out: 40, elbow: 65 }], handShape: ['alarm', 'alarm'] }); break;
    case 'laugh': Object.assign(p, { spine: [{ bend: 25 }, { bend: 30 }], head: 20, knees: 20,
      arms: [{ fwd: 15, out: 5, elbow: 100, turn: 55, withBody: true }, { fwd: 25, out: 15, elbow: 100, turn: 60, withBody: true }] }); break;
    case 'slump': Object.assign(p, { kind: 'sit', seat, lean: 10, spine: [{ bend: 20 }, { bend: 30 }], neck: { bend: 15 }, head: -5,
      feet: seatedFeet, handShape: ['open', 'open'] }); break;
    case 'strain': Object.assign(p, { knees: 75, spine: [{ bend: 10 }, { bend: 5 }], shoulders: [.04 * s, .04 * s], head: 10,
      reach: [toWorld(figure, v3(.24 * s, .8 * s, .38 * s)), toWorld(figure, v3(-.24 * s, .8 * s, .38 * s))], handShape: ['grip', 'grip'] }); break;
    case 'crane': Object.assign(p, { spine: [{ bend: -6 }, { bend: 12, twist: 25 }], neck: { bend: -25, twist: -10 }, head: 15, shoulders: [.01, -.02] }); break;
    case 'cower': Object.assign(p, { knees: 85, spine: [{ bend: 15 }, { bend: 30 }], neck: { bend: 20 }, head: -10, handShape: ['alarm', 'alarm'] }); break;
    case 'kneel': Object.assign(p, { kneel: 'both', feet: undefined, spine: [{ bend: 5 }, { bend: -5 }] }); break;
    case 'crouch': Object.assign(p, { kind: 'crouch', spine: [{ bend: 5 }, { bend: 15 }],
      feet: [{ at: [x * 1.2, 0, .12 * s] }, { at: [-x * 1.2, 0, .12 * s] }] }); break;
    case 'lunge': Object.assign(p, { knees: 50, hipShift: [0, .07 * s], spine: [{ bend: 8 }, { bend: 5 }],
      feet: [{ at: [x, 0, .45 * s] }, { at: [-x, 0, -.45 * s] }], arms: [FLUNG, HANG] }); break;
    case 'step': p.feet = [{ at: [x, .28 * s, .28 * s] }, { at: [-x, 0, -.18 * s] }]; break;
    case 'tiptoe': p.feet = [{ at: [x, 0, 0], pitch: 35 }, { at: [-x, 0, 0], pitch: 35 }]; break;
    case 'run': Object.assign(p, { knees: 30, spine: [{ bend: 8 }, { bend: 5 }], arms: [{ fwd: 65, out: 10, elbow: 80 }, { fwd: -35, out: 15, elbow: 80 }],
      feet: [{ at: [x, 0, .3 * s] }, { at: [-x, .35 * s, -.35 * s], air: true, pitch: 20 }] }); break;
    case 'sit': Object.assign(p, { kind: 'sit', seat, feet: seatedFeet }); break;
  }
  if (name === 'slump' || name === 'cower') {
    const J = joints(H, b, p, figure);
    p.reach = [1, -1].map(side => toWorld(figure, v3(side * J.rx * .95, name === 'cower' ? J.ry * .45 : -J.ry * .2, J.rz * .7).applyMatrix4(J.head))) as Pose['reach'];
    p.pole = [[1, -.7, .2], [-1, -.7, .2]];
  }
  return p;
}
