/** A draft's fields, in the order a letter names them. */
export const DRAFT_FIELDS = ["name", "company", "email", "body"] as const;

/** The message the creature offers to carry to the owner. */
export type Draft = Readonly<Record<(typeof DRAFT_FIELDS)[number], string>>;

/** One way a chat, reply, or draft fails a contact rule. */
export interface BrokenRule {
  readonly rule: string;
  readonly badValue: string;
}

/** The email the owner receives, built from an approved draft. */
export interface Letter {
  readonly subject: string;
  readonly text: string;
  readonly replyTo: string;
}

/** The most words a draft's body may hold. */
export const BODY_WORDS = 150;

const LINE_CHARACTERS = 80;
const EMAIL_CHARACTERS = 254;
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f-\u009f]/;
// No spaces, separators, quotes, or brackets on either side.
const EMAIL_SHAPE = /^[^\s@,;:<>"()[\]\\]+@[^\s@,;:<>"()[\]\\.]+(\.[^\s@,;:<>"()[\]\\.]+)+$/;
const SIGNATURE = "Written by a visitor through the contact chat on pumblechook.com.";

/** Count the words in a piece of text. */
export function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => word !== "").length;
}

/** Describe any value briefly for a broken rule. */
export function describe(value: unknown): string {
  return typeof value === "string" ? value : String(JSON.stringify(value));
}

/** Fail a name or company that is not one short line. */
function checkLine(field: string, value: unknown): BrokenRule[] {
  const rule = `A draft's ${field} is one line of 1 to ${LINE_CHARACTERS} characters`;
  if (typeof value !== "string") {
    return [{ rule, badValue: describe(value) }];
  }
  const trimmed = value.trim();
  const fits = trimmed.length >= 1 && trimmed.length <= LINE_CHARACTERS;
  return fits && !CONTROL_CHARACTER.test(trimmed) ? [] : [{ rule, badValue: value }];
}

/** Fail an email that is not one address-shaped line. */
function checkEmail(value: unknown): BrokenRule[] {
  const rule = `A draft's email is one address of at most ${EMAIL_CHARACTERS} characters`;
  if (typeof value !== "string") {
    return [{ rule, badValue: describe(value) }];
  }
  const trimmed = value.trim();
  const fits = trimmed.length <= EMAIL_CHARACTERS && EMAIL_SHAPE.test(trimmed);
  return fits && !CONTROL_CHARACTER.test(trimmed) ? [] : [{ rule, badValue: value }];
}

/** Fail a body that is empty or longer than the word limit. */
function checkBody(value: unknown): BrokenRule[] {
  const rule = `A draft's body has 1 to ${BODY_WORDS} words`;
  if (typeof value !== "string") {
    return [{ rule, badValue: describe(value) }];
  }
  const wordCount = countWords(value);
  return wordCount >= 1 && wordCount <= BODY_WORDS ? [] : [{ rule, badValue: `${wordCount} words` }];
}

/** Return the draft, trimmed, or every rule it breaks. */
export function checkDraft(raw: unknown): Draft | BrokenRule[] {
  if (typeof raw !== "object" || raw === null) {
    return [{ rule: "A draft is an object", badValue: describe(raw) }];
  }
  const fields = raw as Record<string, unknown>;
  const brokenRules = [
    ...checkLine("name", fields.name),
    ...checkLine("company", fields.company),
    ...checkEmail(fields.email),
    ...checkBody(fields.body),
  ];
  if (brokenRules.length > 0) {
    return brokenRules;
  }
  return {
    name: String(fields.name).trim(),
    company: String(fields.company).trim(),
    email: String(fields.email).trim(),
    body: String(fields.body).trim(),
  };
}

/** Build the owner's plain-text letter from a checked draft. */
export function letterFrom(draft: Draft): Letter {
  const signature = `${draft.name}, ${draft.company}\n${draft.email}\n${SIGNATURE}`;
  return {
    subject: `Pumblechook: ${draft.name}, ${draft.company}`,
    text: `${draft.body}\n\n${signature}`,
    replyTo: draft.email,
  };
}
