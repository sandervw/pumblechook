// Posts the chat to the contact routes and reads their answers.

const REPLY_ROUTE = "/api/contact/reply";
const SEND_ROUTE = "/api/contact/send";
const TOO_FAST = 429;
const VOICELESS = 503;

/** The message the creature offers to carry. */
export interface Draft {
  readonly name: string;
  readonly company: string;
  readonly email: string;
  readonly body: string;
}

/** One thing said in the chat. */
export interface Turn {
  readonly speaker: "creature" | "visitor";
  readonly words: string;
  readonly draft?: Draft;
}

/** What the reply route's answer means for the chat. */
export type ReplyOutcome =
  | { readonly kind: "reply"; readonly words: string; readonly draft: Draft | null }
  | { readonly kind: "too-fast" }
  | { readonly kind: "voiceless" }
  | { readonly kind: "failed" };

/** What the send route's answer means for the chat. */
export type SendOutcome = { readonly kind: "sent" } | { readonly kind: "too-fast" } | { readonly kind: "failed" };

/** Post one body as JSON. */
function post(route: string, body: unknown): Promise<Response> {
  return fetch(route, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

/** Return the text at a key, or fail naming the value. */
function textAt(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string") {
    throw new Error(`The answer's ${key} is ${JSON.stringify(value)}, not text.`);
  }
  return value;
}

/** Read a draft, or null, from an answer. */
function readDraft(raw: unknown): Draft | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw !== "object") {
    throw new Error(`The answer's draft is ${JSON.stringify(raw)}, not a draft.`);
  }
  const record = raw as Record<string, unknown>;
  return { name: textAt(record, "name"), company: textAt(record, "company"), email: textAt(record, "email"), body: textAt(record, "body") };
}

/** Ask the creature for its next turn. */
export async function askReply(turns: readonly Turn[], token: string): Promise<ReplyOutcome> {
  const response = await post(REPLY_ROUTE, { turns, token });
  if (response.status === TOO_FAST) {
    return { kind: "too-fast" };
  }
  if (response.status === VOICELESS) {
    return { kind: "voiceless" };
  }
  if (!response.ok) {
    console.error(`${REPLY_ROUTE} answered ${response.status}.`);
    return { kind: "failed" };
  }
  const answer = (await response.json()) as Record<string, unknown>;
  return { kind: "reply", words: textAt(answer, "words"), draft: readDraft(answer.draft) };
}

/** Send a draft the visitor approved. */
export async function sendDraft(draft: Draft, token: string): Promise<SendOutcome> {
  const response = await post(SEND_ROUTE, { draft, token });
  if (response.status === TOO_FAST) {
    return { kind: "too-fast" };
  }
  const answer: unknown = response.ok ? await response.json() : null;
  if ((answer as { sent?: unknown } | null)?.sent !== true) {
    console.error(`${SEND_ROUTE} answered ${response.status} with ${JSON.stringify(answer)}.`);
    return { kind: "failed" };
  }
  return { kind: "sent" };
}
