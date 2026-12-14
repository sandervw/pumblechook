import {
  type BrokenRule,
  checkChat,
  checkDraft,
  letterFrom,
  REFUSALS,
  REPLY_PATH,
  type ReplyRequest,
  SEND_PATH,
  type SendAnswer,
  type SendRequest,
  type Turn,
  type Unchecked,
} from "../core/contact/index.ts";
import { askModel } from "./model.ts";
import { checkBotToken, checkRateLimit, type RateLimit, readBody, Refusal, visitorAddress } from "./visitor.ts";

/** A Cloudflare Email Service send binding. */
export interface SendEmail {
  send(message: { from: string; to: string; subject: string; text: string; replyTo: string }): Promise<unknown>;
}

/** The Worker's bindings, vars, and secrets. */
export interface Environment {
  readonly REPLY_LIMIT: RateLimit;
  readonly SEND_LIMIT: RateLimit;
  readonly EMAIL: SendEmail;
  readonly MODEL: string;
  readonly SENDER: string;
  readonly OPENROUTER_KEY: string;
  readonly TURNSTILE_SECRET: string;
  readonly OWNER_INBOX: string;
}

/** Answer with a JSON body and a status code. */
function answer(status: number, body: unknown): Response {
  return Response.json(body, { status });
}

/** Tell checked turns from the rules they break. */
function breaksRules(result: readonly Turn[] | readonly BrokenRule[]): result is readonly BrokenRule[] {
  return result.some((item) => "rule" in item);
}

/** Refuse a body that breaks a contact rule. */
function refuseBrokenRules(brokenRules: readonly BrokenRule[]): never {
  throw new Refusal(REFUSALS.brokenRule, brokenRules.map((broken) => broken.rule).join("; "));
}

/** Check a chat and return the creature's reply. */
async function replyRoute(request: Request, environment: Environment): Promise<Response> {
  const address = visitorAddress(request);
  await checkRateLimit(environment.REPLY_LIMIT, address);
  const body: Unchecked<ReplyRequest> = await readBody(request);
  await checkBotToken(body.token, environment.TURNSTILE_SECRET, address);
  const turns = checkChat(body.turns);
  if (breaksRules(turns)) {
    refuseBrokenRules(turns);
  }
  try {
    return answer(200, await askModel(turns, environment.OPENROUTER_KEY, environment.MODEL));
  } catch (error) {
    console.error(`contact model unavailable: ${error instanceof Error ? error.message : String(error)}`);
    throw new Refusal(REFUSALS.unavailable, "The creature cannot answer");
  }
}

/** Check an approved draft and mail its letter to the owner. */
async function sendRoute(request: Request, environment: Environment): Promise<Response> {
  const address = visitorAddress(request);
  await checkRateLimit(environment.SEND_LIMIT, address);
  const body: Unchecked<SendRequest> = await readBody(request);
  await checkBotToken(body.token, environment.TURNSTILE_SECRET, address);
  const draft = checkDraft(body.draft);
  if (Array.isArray(draft)) {
    refuseBrokenRules(draft);
  }
  const letter = letterFrom(draft);
  try {
    await environment.EMAIL.send({ from: environment.SENDER, to: environment.OWNER_INBOX, ...letter });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "no code";
    console.error(`contact mail unavailable: ${code}`);
    throw new Refusal(REFUSALS.unavailable, "The letter cannot be sent");
  }
  return answer(200, { sent: true } satisfies SendAnswer);
}

/** Pick the route for a request, or none. */
function routeFor(request: Request): typeof replyRoute | undefined {
  if (request.method !== "POST") {
    return undefined;
  }
  const path = new URL(request.url).pathname;
  if (path === REPLY_PATH) {
    return replyRoute;
  }
  return path === SEND_PATH ? sendRoute : undefined;
}

/** Answer the contact routes; every other API path gets 404. */
async function handle(request: Request, environment: Environment): Promise<Response> {
  const route = routeFor(request);
  if (route === undefined) {
    return answer(404, { error: "Not found" });
  }
  try {
    return await route(request, environment);
  } catch (error) {
    if (!(error instanceof Refusal)) {
      throw error;
    }
    console.error(`contact refused ${error.status}: ${error.status === REFUSALS.brokenRule ? "broken rule" : error.message}`);
    return answer(error.status, { error: error.message });
  }
}

/** The Worker entry point. */
export default { fetch: handle };
