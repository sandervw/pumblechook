import type { Turn } from "./chat.ts";
import type { Draft } from "./draft.ts";

/** Where the browser posts a chat for the creature's reply. */
export const REPLY_PATH = "/api/contact/reply";

/** Where the browser posts a draft the visitor approved. */
export const SEND_PATH = "/api/contact/send";

/** What the browser posts for a reply; the answer is a Reply. */
export interface ReplyRequest {
  readonly turns: readonly Turn[];
  readonly token: string;
}

/** What the browser posts to send a draft. */
export interface SendRequest {
  readonly draft: Draft;
  readonly token: string;
}

/** What the send route answers once the letter has gone. */
export interface SendAnswer {
  readonly sent: true;
}

/** A posted body or an answer before its values are checked. */
export type Unchecked<Shape> = Partial<Record<keyof Shape, unknown>>;

/** The status each kind of refusal answers with. */
export const REFUSALS = { brokenRule: 400, botCheck: 403, tooFast: 429, unavailable: 503 } as const;
