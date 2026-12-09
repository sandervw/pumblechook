// Measures text with the hosted fonts' own metrics.

import { openSync, type Font } from "fontkit";
import { FONTS } from "../fonts.ts";

/** The scene's two faces: one for names, one for sentences. */
export type Face = "name" | "sentence";

/** Returns the width of text set in a face at a size. */
export type Measure = (text: string, face: Face, size: number) => number;

/** Read one hosted font file. */
function readFont(path: string): Font {
  const file = `public${path}`;
  const font = openSync(file);
  if ("fonts" in font) {
    throw new Error(`${file} holds a font collection, not one font.`);
  }
  return font;
}

/** Read the hosted fonts and return a text measurer. */
export function loadMeasure(): Measure {
  const fonts: Record<Face, Font> = { name: readFont(FONTS.name.path), sentence: readFont(FONTS.sentence.path) };
  return (text, face, size) => {
    const font = fonts[face];
    return (font.layout(text).advanceWidth * size) / font.unitsPerEm;
  };
}
