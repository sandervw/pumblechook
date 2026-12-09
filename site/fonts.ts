// The hosted fonts, served from public/fonts/.
// Two fonts under the SIL Open Font License; Yellowtail under Apache.

/** One hosted font file and the face it serves. */
export interface HostedFont {
  readonly family: string;
  readonly style: "normal" | "italic";
  readonly path: string;
}

/** Every hosted font, by what the scene letters with it. */
export const FONTS = {
  name: { family: "Grenze Gotisch", style: "normal", path: "/fonts/grenze-gotisch-latin-600-normal.woff2" },
  sentence: { family: "IM Fell DW Pica", style: "normal", path: "/fonts/im-fell-dw-pica-latin-400-normal.woff2" },
  aside: { family: "IM Fell DW Pica", style: "italic", path: "/fonts/im-fell-dw-pica-latin-400-italic.woff2" },
  script: { family: "Yellowtail", style: "normal", path: "/fonts/yellowtail-latin-400-normal.woff2" },
} as const satisfies Record<string, HostedFont>;
