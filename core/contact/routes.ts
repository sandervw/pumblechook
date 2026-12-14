/** Where the browser posts a chat for the creature's reply. */
export const REPLY_PATH = "/api/contact/reply";

/** Where the browser posts a draft the visitor approved. */
export const SEND_PATH = "/api/contact/send";

/** The status each kind of refusal answers with. */
export const REFUSALS = { brokenRule: 400, botCheck: 403, tooFast: 429, unavailable: 503 } as const;
