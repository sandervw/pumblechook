import { type BrokenRule, checkDraft, describe, type Draft } from "./draft.ts";

/** One thing said in a chat; only creatures' turns hold drafts. */
export interface Turn {
  readonly speaker: "creature" | "visitor";
  readonly words: string;
  readonly draft?: Draft;
}

/** The most visitor turns a chat may hold. */
export const TURN_LIMIT = 10;

/** The visitor turn from which the brief demands a draft. */
export const DRAFT_FROM = 8;

/** The most characters one turn's words may hold. */
export const LINE_LENGTH = 600;

/** Return the speaker expected at a position in the chat. */
function speakerAt(position: number): Turn["speaker"] {
  return position % 2 === 0 ? "creature" : "visitor";
}

/** Fail a turn's words that are empty or too long. */
function checkWords(value: unknown, position: number): BrokenRule[] {
  const rule = `Turn ${position + 1} has words of 1 to ${LINE_LENGTH} characters`;
  if (typeof value !== "string") {
    return [{ rule, badValue: describe(value) }];
  }
  const fits = value.trim() !== "" && value.length <= LINE_LENGTH;
  return fits ? [] : [{ rule, badValue: `${value.length} characters` }];
}

/** Fail a turn spoken out of order. */
function checkSpeaker(value: unknown, position: number): BrokenRule[] {
  const speaker = speakerAt(position);
  return value === speaker ? [] : [{ rule: `Turn ${position + 1} is the ${speaker}'s`, badValue: describe(value) }];
}

/** Return a turn's draft, none, or every rule it breaks. */
function checkTurnDraft(raw: unknown, position: number): Draft | undefined | BrokenRule[] {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (speakerAt(position) === "visitor") {
    return [{ rule: `Turn ${position + 1} is the visitor's and holds no draft`, badValue: describe(raw) }];
  }
  return checkDraft(raw);
}

/** Return one turn, or every rule it breaks. */
function checkTurn(raw: unknown, position: number): Turn | BrokenRule[] {
  if (typeof raw !== "object" || raw === null) {
    return [{ rule: `Turn ${position + 1} is an object`, badValue: describe(raw) }];
  }
  const fields = raw as Record<string, unknown>;
  const draft = checkTurnDraft(fields.draft, position);
  const brokenRules = [
    ...checkSpeaker(fields.speaker, position),
    ...checkWords(fields.words, position),
    ...(Array.isArray(draft) ? draft : []),
  ];
  if (brokenRules.length > 0 || Array.isArray(draft)) {
    return brokenRules;
  }
  const turn = { speaker: speakerAt(position), words: String(fields.words) };
  return draft === undefined ? turn : { ...turn, draft };
}

/** Fail a chat whose length breaks the opening, ending, or turn limit. */
function checkLength(turns: readonly unknown[]): BrokenRule[] {
  const visitorTurns = Math.floor(turns.length / 2);
  const endsOnVisitor = turns.length % 2 === 0 && turns.length > 0;
  const shapeRules = endsOnVisitor
    ? []
    : [{ rule: "A chat opens with the creature and ends on the visitor", badValue: `${turns.length} turns` }];
  const limitRules = visitorTurns > TURN_LIMIT
    ? [{ rule: `A chat holds at most ${TURN_LIMIT} visitor turns`, badValue: `${visitorTurns} visitor turns` }]
    : [];
  return [...shapeRules, ...limitRules];
}

/** Return the chat's turns, or every rule they break. */
export function checkChat(raw: unknown): Turn[] | BrokenRule[] {
  if (!Array.isArray(raw)) {
    return [{ rule: "A chat is a list of turns", badValue: describe(raw) }];
  }
  const lengthRules = checkLength(raw);
  if (lengthRules.length > 0) {
    return lengthRules;
  }
  const results = raw.map(checkTurn);
  const brokenRules = results.flatMap((result) => (Array.isArray(result) ? result : []));
  if (brokenRules.length > 0) {
    return brokenRules;
  }
  return results.filter((result): result is Turn => !Array.isArray(result));
}

/** Count the visitor's turns in a chat. */
export function countVisitorTurns(turns: readonly Turn[]): number {
  return turns.filter((turn) => turn.speaker === "visitor").length;
}

/** Tell whether a chat has room for no more visitor turns. */
export function chatIsFull(turns: readonly Turn[]): boolean {
  return countVisitorTurns(turns) >= TURN_LIMIT;
}
