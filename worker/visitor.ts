import { REFUSALS } from "../core/contact/index.ts";

/** A Workers Rate Limiting binding. */
export interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** A request the Worker refuses, with its status and reason. */
export class Refusal extends Error {
  readonly status: number;

  /** Hold the status code the visitor receives. */
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const BODY_BYTES = 32 * 1024;
const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SITEVERIFY_TIMEOUT_MILLISECONDS = 10_000;
const TOKEN_CHARACTERS = 2048;
// One home network holds a whole 64-bit IPv6 prefix.
const PREFIX_GROUPS = 4;
const ADDRESS_GROUPS = 8;

/** Return the visitor's address, refusing a request without one. */
export function visitorAddress(request: Request): string {
  const address = request.headers.get("CF-Connecting-IP");
  if (address === null || address === "") {
    throw new Refusal(REFUSALS.brokenRule, "The request carries no CF-Connecting-IP header");
  }
  return address;
}

/** Return the key a visitor's requests are counted under. */
function limitKey(address: string): string {
  if (!address.includes(":") || address.includes(".")) {
    return address;
  }
  const [before, after] = address.split("::").map((side) => (side === "" ? [] : side.split(":")));
  const squeezed = Math.max(0, ADDRESS_GROUPS - before.length - (after?.length ?? 0));
  const groups = [...before, ...Array<string>(squeezed).fill("0"), ...(after ?? [])];
  return groups.slice(0, PREFIX_GROUPS).join(":");
}

/** Refuse a visitor who has spent the route's rate limit. */
export async function checkRateLimit(limiter: RateLimit, address: string): Promise<void> {
  const { success } = await limiter.limit({ key: limitKey(address) });
  if (!success) {
    throw new Refusal(REFUSALS.tooFast, "Too many requests; wait a minute");
  }
}

/** Read the body's text, refusing once it passes 32 KB. */
async function readText(request: Request): Promise<string> {
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > BODY_BYTES) {
      throw new Refusal(REFUSALS.brokenRule, `The body is over the limit of ${BODY_BYTES} bytes`);
    }
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

/** Read the body as a JSON object of at most 32 KB. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const text = await readText(request);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Refusal(REFUSALS.brokenRule, "The body is not JSON");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Refusal(REFUSALS.brokenRule, "The body is not a JSON object");
  }
  return parsed as Record<string, unknown>;
}

/** Ask siteverify about a token; an unreachable siteverify is unavailable. */
async function askSiteverify(token: string, secret: string, address: string): Promise<{ success?: unknown }> {
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token, remoteip: address }),
      signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MILLISECONDS),
    });
    if (!response.ok) {
      throw new Error(`siteverify answered ${response.status}`);
    }
    return (await response.json()) as { success?: unknown };
  } catch (error) {
    console.error(`contact bot check unavailable: ${error instanceof Error ? error.message : String(error)}`);
    throw new Refusal(REFUSALS.unavailable, "The bot check cannot answer");
  }
}

/** Refuse a request whose Turnstile token siteverify does not accept. */
export async function checkBotToken(token: unknown, secret: string, address: string): Promise<void> {
  if (typeof token !== "string" || token === "" || token.length > TOKEN_CHARACTERS) {
    throw new Refusal(REFUSALS.botCheck, "The bot check token is missing or malformed");
  }
  const outcome = await askSiteverify(token, secret, address);
  if (outcome.success !== true) {
    throw new Refusal(REFUSALS.botCheck, "The bot check failed");
  }
}
