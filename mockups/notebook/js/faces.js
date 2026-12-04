/* Placeholder face sketches: flat cut-paper shapes in each character's colour, no outlines, no names.
   Real art would replace this with a cropped head from each reference sheet. */
(function () {
  "use strict";
  const INK = "#2a1f17";
  const CREAM = "#f3ead6";

  function shoulders(colour, id) {
    if (colour === "stripes") {
      return `<defs><pattern id="st-${id}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="${CREAM}"/><rect width="3" height="6" fill="${INK}"/></pattern></defs>
        <path d="M4 72 Q6 52 30 49 Q54 52 56 72Z" fill="url(#st-${id})"/>`;
    }
    return `<path d="M4 72 Q6 52 30 49 Q54 52 56 72Z" fill="${colour}"/>`;
  }

  function eyes(y = 33, gap = 6) {
    return `<circle cx="${30 - gap}" cy="${y}" r="1.6" fill="${INK}"/><circle cx="${30 + gap}" cy="${y}" r="1.6" fill="${INK}"/>`;
  }

  function head(skin, rx = 12, ry = 14, cy = 34) {
    return `<rect x="26" y="${cy + 8}" width="8" height="9" fill="${skin}"/><ellipse cx="30" cy="${cy}" rx="${rx}" ry="${ry}" fill="${skin}"/>`;
  }

  const looks = {
    headwrap: (f) => `${shoulders(f.colour, f.id)}${head(f.skin)}
      <path d="M17 30 Q15 4 30 2 Q45 4 43 30 Q30 22 17 30Z" fill="${f.colour}"/>
      <path d="M19 12 l4 4 l4 -4 l4 4 l4 -4 l4 4 l2 -2" stroke="${CREAM}" stroke-width="2" fill="none"/>
      <path d="M18 22 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4" stroke="${CREAM}" stroke-width="2" fill="none"/>${eyes(35)}`,
    beard: (f) => `${shoulders(f.colour, f.id)}${head(f.skin, 15, 14)}
      <path d="M15 30 Q16 16 30 16 Q44 16 45 30 Q40 22 30 23 Q20 22 15 30Z" fill="#6b3f22"/>
      <path d="M15 34 Q16 56 30 56 Q44 56 45 34 Q40 42 30 42 Q20 42 15 34Z" fill="#6b3f22"/>${eyes(32, 6)}
      <rect x="40" y="20" width="10" height="2.4" fill="#e3c25a" transform="rotate(-20 45 21)"/>`,
    topbun: (f) => `${shoulders(f.colour, f.id)}${head(f.skin)}
      <circle cx="30" cy="11" r="7" fill="#1f1712"/><path d="M18 31 Q18 18 30 18 Q42 18 42 31 Q36 24 30 24 Q24 24 18 31Z" fill="#1f1712"/>
      <circle cx="24" cy="34" r="4.2" fill="none" stroke="${INK}" stroke-width="1.4"/><circle cx="36" cy="34" r="4.2" fill="none" stroke="${INK}" stroke-width="1.4"/>${eyes(34)}`,
    afro: (f) => `${shoulders(f.colour, f.id)}${head(f.skin, 11, 13, 36)}
      <ellipse cx="30" cy="15" rx="17" ry="15" fill="#15100c"/>${eyes(37)}`,
    cap: (f) => `${shoulders(f.colour, f.id)}${head(f.skin, 15, 15, 35)}
      <path d="M16 30 Q17 17 30 17 Q43 17 44 30Z" fill="${f.colour}"/><rect x="28" y="28" width="22" height="3.4" rx="1.5" fill="#b85a78"/>${eyes(36)}`,
    buzz: (f) => `${shoulders(f.colour, f.id)}${head(f.skin)}
      <path d="M18 29 Q18 19 30 19 Q42 19 42 29 Q30 25 18 29Z" fill="#4a3a30" opacity=".85"/>${eyes(34)}
      <path d="M8 62 q4 -3 8 0 q4 3 8 0" stroke="${INK}" stroke-width="1.6" fill="none"/>`,
    shaggy: (f) => `${shoulders(f.colour, f.id)}${head(f.skin, 11, 14)}
      <path d="M16 38 Q12 14 30 15 Q48 14 44 38 L42 28 L38 31 L36 25 L30 30 L25 25 L22 31 L18 28Z" fill="#2c211a"/>
      <path d="M17 52 Q30 60 43 52" stroke="#151515" stroke-width="4" fill="none"/>${eyes(35)}`,
    long: (f) => `<path d="M14 30 Q12 70 20 72 L40 72 Q48 70 46 30Z" fill="#7a4e2a"/>${shoulders(f.colour, f.id)}
      <path d="M16 34 Q14 66 22 66 L24 40Z M44 34 Q46 66 38 66 L36 40Z" fill="#7a4e2a"/>${head(f.skin, 11, 14)}
      <path d="M18 32 Q17 18 30 18 Q43 18 42 32 Q36 22 30 23 Q24 22 18 32Z" fill="#7a4e2a"/>${eyes(35)}`,
    braid: (f) => `${shoulders(f.colour, f.id)}${head(f.skin)}
      <path d="M18 31 Q17 18 30 18 Q43 18 42 31 Q36 23 30 24 Q24 23 18 31Z" fill="#9b4a24"/>
      <path d="M41 30 q6 6 2 12 q5 5 1 11 q5 5 1 11 q4 4 2 8" stroke="#9b4a24" stroke-width="5" fill="none" stroke-linecap="round"/>${eyes(35)}`,
    pilot: (f) => `${shoulders(f.colour, f.id)}${head(f.skin)}
      <ellipse cx="22" cy="44" rx="5" ry="4" fill="#e6cf86"/>
      <path d="M16 28 Q17 15 30 15 Q43 15 44 28Z" fill="#2c4f78"/><rect x="14" y="26" width="32" height="4" rx="2" fill="#1d3655"/>
      <path d="M24 20 q6 -4 12 0 q-6 2 -12 0Z" fill="#e3c25a"/>${eyes(35)}`,
    bob: (f) => `${shoulders(f.colour, f.id)}
      <path d="M15 44 Q12 18 30 17 Q48 18 45 44Z" fill="#17120f"/>${head(f.skin, 11, 13, 35)}
      <path d="M19 31 Q20 21 30 21 Q40 21 41 31 L41 27 Q30 23 19 27Z" fill="#17120f"/><rect x="19" y="24" width="22" height="6" fill="#17120f"/>${eyes(36)}`,
    curls: (f) => `${shoulders(f.colour, f.id)}${head(f.skin)}
      ${[[19,25],[24,19],[30,17],[36,19],[41,25],[17,32],[43,32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#3b2516"/>`).join("")}${eyes(35)}`,
    pip: (f) => `<path d="M4 72 Q6 52 30 49 Q54 52 56 72Z" fill="${f.colour}"/><path d="M14 52 Q12 26 30 22 Q48 26 46 52 Q30 46 14 52Z" fill="#a9a6a1"/>
      ${head(f.skin, 10, 12, 36)}
      ${[[22,27],[27,23],[33,23],[38,27]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#3b2516"/>`).join("")}${eyes(37, 5)}`,
    cat: (f) => `<path d="M10 72 Q10 48 30 46 Q50 48 50 72Z" fill="${f.colour}"/>
      <path d="M14 30 L16 10 L26 22Z" fill="${f.colour}"/><path d="M46 30 L44 10 L40 15 L38 13 L34 22Z" fill="${f.colour}"/>
      <ellipse cx="30" cy="34" rx="17" ry="15" fill="${f.colour}"/>
      <ellipse cx="23" cy="33" rx="3" ry="2.2" fill="#d8c24a"/><ellipse cx="37" cy="33" rx="3" ry="2.2" fill="#d8c24a"/>
      <path d="M28 39 l2 2 l2 -2Z" fill="#c98b8b"/>`,
  };

  /** An uncaptioned sketch. Decorative: callers supply the accessible text. */
  function faceSVG(face, cls = "") {
    if (!face) {
      return `<svg class="sketch blank ${cls}" viewBox="0 0 60 72" aria-hidden="true" focusable="false"><text x="30" y="44" text-anchor="middle">?</text></svg>`;
    }
    return `<svg class="sketch ${cls}" viewBox="0 0 60 72" aria-hidden="true" focusable="false"><rect width="60" height="72" fill="#f6eedd"/>${looks[face.look](face)}</svg>`;
  }

  window.NB_FACES = { faceSVG };
})();
