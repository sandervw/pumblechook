// Posts the chat to the contact routes and reads their answers.

import {
  type Draft,
  DRAFT_FIELDS,
  REFUSALS,
  type Reply,
  REPLY_PATH,
  type ReplyRequest,
  SEND_PATH,
  type SendAnswer,
  type SendRequest,
  type Turn,
  type Unchecked,
} from "../../core/contact/index.ts";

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
function textAt<Key extends string>(record: Partial<Record<Key, unknown>>, key: Key): string {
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
  return Object.fromEntries(DRAFT_FIELDS.map((field) => [field, textAt(record, field)])) as Draft;
}

/** Ask the creature for its next turn. */
export async function askReply(turns: readonly Turn[], token: string): Promise<ReplyOutcome> {
  const response = await post(REPLY_PATH, { turns, token } satisfies ReplyRequest);
  if (response.status === REFUSALS.tooFast) {
    return { kind: "too-fast" };
  }
  if (response.status === REFUSALS.unavailable) {
    return { kind: "voiceless" };
  }
  if (!response.ok) {
    console.error(`${REPLY_PATH} answered ${response.status}.`);
    return { kind: "failed" };
  }
  const answer = (await response.json()) as Unchecked<Reply>;
  return { kind: "reply", words: textAt(answer, "words"), draft: readDraft(answer.draft) };
}

/** Send a draft the visitor approved. */
export async function sendDraft(draft: Draft, token: string): Promise<SendOutcome> {
  const response = await post(SEND_PATH, { draft, token } satisfies SendRequest);
  if (response.status === REFUSALS.tooFast) {
    return { kind: "too-fast" };
  }
  const answer = response.ok ? ((await response.json()) as Unchecked<SendAnswer> | null) : null;
  if (answer?.sent !== true) {
    console.error(`${SEND_PATH} answered ${response.status} with ${JSON.stringify(answer)}.`);
    return { kind: "failed" };
  }
  return { kind: "sent" };
}
