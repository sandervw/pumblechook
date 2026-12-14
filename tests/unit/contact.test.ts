import assert from "node:assert/strict";
import { test } from "node:test";

import {
  briefFor,
  checkChat,
  chatIsFull,
  checkDraft,
  type Draft,
  letterFrom,
  LINE_LENGTH,
  readReply,
  type Turn,
  TURN_LIMIT,
} from "../../core/contact/index.ts";

const DRAFT: Draft = {
  name: "Ada Lovelace",
  company: "Analytical Engines",
  email: "ada@example.com",
  body: "I would like to talk about a website for our engine.",
};

const CLOSING = "The chat is nearly over. Write the draft now from what you have.";

/** Build a valid chat holding the given number of visitor turns. */
function chatWith(visitorTurns: number): Turn[] {
  return Array.from({ length: visitorTurns }).flatMap((): Turn[] => [
    { speaker: "creature", words: "Who are you?" },
    { speaker: "visitor", words: "Ada." },
  ]);
}

test("a chat of ten visitor turns passes", () => {
  assert.deepEqual(checkChat(chatWith(TURN_LIMIT)), chatWith(TURN_LIMIT));
});

test("a chat of eleven visitor turns breaks the turn limit", () => {
  assert.deepEqual(checkChat(chatWith(TURN_LIMIT + 1)), [
    { rule: "A chat holds at most 10 visitor turns", badValue: "11 visitor turns" },
  ]);
});

test("a chat is full at ten visitor turns", () => {
  assert.equal(chatIsFull(chatWith(TURN_LIMIT - 1)), false);
  assert.equal(chatIsFull(chatWith(TURN_LIMIT)), true);
});

test("a chat that ends on the creature is broken", () => {
  const turns = [...chatWith(1), { speaker: "creature", words: "Well?" }];

  assert.deepEqual(checkChat(turns), [
    { rule: "A chat opens with the creature and ends on the visitor", badValue: "3 turns" },
  ]);
});

test("a chat that opens with the visitor is broken", () => {
  const turns = [{ speaker: "visitor", words: "Hi" }, { speaker: "creature", words: "What?" }];

  const result = checkChat(turns);

  assert.deepEqual(result.map((item) => ("rule" in item ? item.rule : "")), [
    "Turn 1 is the creature's",
    "Turn 2 is the visitor's",
  ]);
});

test("a visitor turn past the line length is broken", () => {
  const turns = [{ speaker: "creature", words: "Go on." }, { speaker: "visitor", words: "a".repeat(LINE_LENGTH + 1) }];

  assert.deepEqual(checkChat(turns), [{ rule: "Turn 2 has words of 1 to 600 characters", badValue: "601 characters" }]);
});

test("a creature's turn keeps its draft, a visitor's may hold none", () => {
  const withCreatureDraft = [{ speaker: "creature", words: "Read it.", draft: DRAFT }, { speaker: "visitor", words: "Fine." }];
  const withVisitorDraft = [{ speaker: "creature", words: "Read it." }, { speaker: "visitor", words: "Fine.", draft: DRAFT }];

  assert.deepEqual(checkChat(withCreatureDraft), withCreatureDraft);
  assert.equal(checkChat(withVisitorDraft).length, 1);
  assert.match(JSON.stringify(checkChat(withVisitorDraft)), /holds no draft/);
});

test("a chat that is not a list is broken", () => {
  assert.deepEqual(checkChat("hello"), [{ rule: "A chat is a list of turns", badValue: "hello" }]);
});

test("a valid draft passes, trimmed", () => {
  assert.deepEqual(checkDraft({ ...DRAFT, name: "  Ada Lovelace " }), DRAFT);
});

test("a name with a line break is broken", () => {
  assert.deepEqual(checkDraft({ ...DRAFT, name: "Ada\nBcc: x@example.com" }), [
    { rule: "A draft's name is one line of 1 to 80 characters", badValue: "Ada\nBcc: x@example.com" },
  ]);
});

test("a company of 81 characters is broken", () => {
  const company = "c".repeat(81);

  assert.deepEqual(checkDraft({ ...DRAFT, company }), [
    { rule: "A draft's company is one line of 1 to 80 characters", badValue: company },
  ]);
});

test("an email that is not shaped like an address is broken", () => {
  assert.deepEqual(checkDraft({ ...DRAFT, email: "ada at example" }), [
    { rule: "A draft's email is one address of at most 254 characters", badValue: "ada at example" },
  ]);
});

test("an email holding a second address is broken", () => {
  for (const email of ["ada@example.com,eve@example.com", "ada <ada@example.com>", "ada;eve@example.com"]) {
    assert.ok(Array.isArray(checkDraft({ ...DRAFT, email })), email);
  }
});

test("a body of 151 words is broken, 150 passes", () => {
  const words = (count: number): string => Array.from({ length: count }, () => "word").join(" ");

  assert.deepEqual(checkDraft({ ...DRAFT, body: words(151) }), [
    { rule: "A draft's body has 1 to 150 words", badValue: "151 words" },
  ]);
  assert.deepEqual(checkDraft({ ...DRAFT, body: words(150) }), { ...DRAFT, body: words(150) });
});

test("the brief adds the closing instruction from the eighth visitor turn", () => {
  assert.ok(!briefFor(chatWith(7)).includes(CLOSING));
  assert.ok(briefFor(chatWith(8)).endsWith(`\n\n${CLOSING}`));
  assert.ok(briefFor(chatWith(1)).startsWith("You are the creature on Sander VanWilligen's portfolio site"));
});

test("a reply with a broken draft keeps its words and drops the draft", () => {
  const modelText = JSON.stringify({ words: "Here it is.", draft: { ...DRAFT, email: "nope" } });

  assert.deepEqual(readReply(modelText), { words: "Here it is.", draft: null });
});

test("a reply with a valid draft keeps both", () => {
  assert.deepEqual(readReply(JSON.stringify({ words: "Read it.", draft: DRAFT })), { words: "Read it.", draft: DRAFT });
});

test("a reply without words is broken", () => {
  assert.deepEqual(readReply(JSON.stringify({ words: "  ", draft: null })), [
    { rule: "The model's reply has words", badValue: "  " },
  ]);
  assert.equal((readReply("not json") as unknown[]).length, 1);
});

test("a reply's words are cut to the line length", () => {
  const reply = readReply(JSON.stringify({ words: "b".repeat(LINE_LENGTH + 50), draft: null }));

  assert.deepEqual(reply, { words: "b".repeat(LINE_LENGTH), draft: null });
});

test("the letter names the visitor and replies to their address", () => {
  assert.deepEqual(letterFrom(DRAFT), {
    subject: "Pumblechook: Ada Lovelace, Analytical Engines",
    text: [
      "I would like to talk about a website for our engine.",
      "",
      "Ada Lovelace, Analytical Engines",
      "ada@example.com",
      "Written by a visitor through the contact chat on pumblechook.com.",
    ].join("\n"),
    replyTo: "ada@example.com",
  });
});
