// Points a piece at one composition's paints, filters, and masks.

/** Return a namer for one composition's paint references. */
export function paintsOf(prefix: string): (name: string) => string {
  return (name) => `url(#${prefix}-${name})`;
}
