// Which public Turnstile site key the page prints.

// Cloudflare's published always-pass invisible test key.
const TEST_BOT_KEY = "1x00000000000000000000BB";
// The pumblechook widget's public key, for pumblechook.com and Previews.
const SITE_BOT_KEY = "0x4AAAAAAGvtaa5xfriHaGhY";

/** Pick the site's own key on Workers Builds, else the test key. */
export function botKeyFor(environment: Record<string, string | undefined>): string {
  return environment.WORKERS_CI ? SITE_BOT_KEY : TEST_BOT_KEY;
}
