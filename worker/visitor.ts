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

/** Return the visitor's address, refusing a request without one. */
export function visitorAddress(request: Request): string {
  const address = request.headers.get("CF-Connecting-IP");
  if (address === null || address === "") {
    throw new Refusal(400, "The request carries no CF-Connecting-IP header");
  }
  return address;
}

/** Refuse a visitor who has spent the route's rate limit. */
export async function checkRateLimit(limiter: RateLimit, address: string): Promise<void> {
  const { success } = await limiter.limit({ key: address });
  if (!success) {
    throw new Refusal(429, "Too many requests; wait a minute");
  }
}

/** Read the body as a JSON object of at most 32 KB. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > BODY_BYTES) {
    throw new Refusal(400, `The body is ${bytes.byteLength} bytes; the limit is ${BODY_BYTES}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Refusal(400, "The body is not JSON");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Refusal(400, "The body is not a JSON object");
  }
  return parsed as Record<string, unknown>;
}

/** Refuse a request whose Turnstile token siteverify does not accept. */
export async function checkBotToken(token: unknown, secret: string, address: string): Promise<void> {
  const usable = typeof token === "string" && token !== "" && token.length <= TOKEN_CHARACTERS;
  if (!usable) {
    throw new Refusal(403, "The bot check token is missing or malformed");
  }
  const response = await fetch(SITEVERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, response: token, remoteip: address }),
    signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MILLISECONDS),
  });
  if (!response.ok) {
    throw new Refusal(503, `The bot check answered ${response.status}`);
  }
  const outcome = (await response.json()) as { success?: unknown };
  if (outcome.success !== true) {
    throw new Refusal(403, "The bot check failed");
  }
}
