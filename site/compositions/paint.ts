// Names one composition's ids, and points its pieces at them.

/** Return a namer for one composition's ids. */
export function idsOf(prefix: string): (name: string) => string {
  return (name) => `${prefix}-${name}`;
}

/** Return a namer for one composition's paint references. */
export function paintsOf(prefix: string): (name: string) => string {
  const id = idsOf(prefix);
  return (name) => `url(#${id(name)})`;
}
