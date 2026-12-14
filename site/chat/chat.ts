// The chat in the ink cloud: opens, talks, drafts, sends, and closes.

import { chatIsFull, type Draft, DRAFT_FIELDS, type Turn } from "../../core/contact/index.ts";
import { findPieces } from "../scene/find.ts";
import type { BotCheck } from "./bot-check.ts";
import { askReply, sendDraft, type ReplyOutcome, type SendOutcome } from "./contact-routes.ts";

/** What the chat is doing now. */
type Phase = "talking" | "waiting" | "drafted" | "sending" | "sent" | "form" | "posting";

/** A piece a phase may show. */
type Shown = "lines" | "waiting" | "entry" | "choice" | "note" | "form";

/** Which pieces each phase shows; the note only with a draft. */
const SHOWS: Record<Phase, readonly Shown[]> = {
  talking: ["lines", "entry", "note"],
  waiting: ["lines", "waiting", "entry", "note"],
  drafted: ["lines", "choice", "note"],
  sending: ["lines", "waiting", "choice", "note"],
  sent: ["lines"],
  form: ["form"],
  posting: ["form"],
};
const BUSY: readonly Phase[] = ["waiting", "sending", "posting"];

/** The chat's state: its phase, its turns, and the draft on show. */
interface ChatState {
  phase: Phase;
  turns: Turn[];
  draft: Draft | null;
}

/** Return one piece of the chat, or fail. */
function pieceOf<Piece extends Element>(cloud: Element, selector: string): Piece {
  return findPieces<Piece>(cloud, selector, 1)[0];
}

/** Find the chat's pieces in one composition. */
function findChat(scene: Element) {
  const cloud = pieceOf<SVGGElement>(scene, ".cloud");
  return {
    cloud,
    bottle: pieceOf<SVGAElement>(scene, ".bottle a"),
    frame: pieceOf<HTMLElement>(cloud, ".chat"),
    close: pieceOf<HTMLButtonElement>(cloud, ".close"),
    lines: pieceOf<HTMLElement>(cloud, ".lines"),
    opening: pieceOf<HTMLElement>(cloud, ".opening"),
    waiting: pieceOf<HTMLElement>(cloud, ".waiting"),
    status: pieceOf<HTMLElement>(cloud, ".status"),
    entry: pieceOf<HTMLFormElement>(cloud, ".entry"),
    line: pieceOf<HTMLInputElement>(cloud, ".entry input"),
    choice: pieceOf<HTMLElement>(cloud, ".choice"),
    sendNote: pieceOf<HTMLButtonElement>(cloud, ".send-note"),
    changeNote: pieceOf<HTMLButtonElement>(cloud, ".change-note"),
    form: pieceOf<HTMLFormElement>(cloud, ".form"),
    firstField: pieceOf<HTMLInputElement>(cloud, `.form [name='${DRAFT_FIELDS[0]}']`),
    note: pieceOf<SVGGElement>(cloud, ".note"),
    sender: pieceOf<HTMLElement>(cloud, ".note .sender span"),
    body: pieceOf<HTMLElement>(cloud, ".note .body"),
  };
}

/** Wait until an element's running transitions end or stop. */
async function settle(element: Element): Promise<void> {
  await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
}

/** Run one composition's chat against the contact routes. */
export function runChat(scene: Element, botCheck: BotCheck): void {
  const chat = findChat(scene);
  const words = { entryHint: chat.line.placeholder, ...readWords(chat.cloud) };
  const opening: Turn = { speaker: "creature", words: chat.opening.textContent ?? "" };
  const state: ChatState = { phase: "talking", turns: [opening], draft: null };

  /** Show the pieces the phase and draft call for. */
  function render(): void {
    const { phase, draft } = state;
    const shows = SHOWS[phase];
    chat.lines.hidden = !shows.includes("lines");
    chat.form.hidden = !shows.includes("form");
    chat.waiting.hidden = !shows.includes("waiting");
    chat.entry.hidden = !shows.includes("entry");
    chat.choice.hidden = !shows.includes("choice");
    const noteShown = draft !== null && shows.includes("note");
    chat.note.style.display = noteShown ? "" : "none";
    chat.lines.classList.toggle("under-note", noteShown);
    chat.line.placeholder = draft ? words.changeHint : words.entryHint;
    chat.line.setAttribute("aria-label", chat.line.placeholder);
    chat.cloud.setAttribute("aria-busy", String(BUSY.includes(phase)));
    if (draft) {
      chat.sender.textContent = `${draft.name}, ${draft.company} · ${draft.email}`;
      chat.body.textContent = draft.body;
    }
  }

  /** Add one line, as plain text. */
  function say(speaker: Turn["speaker"], text: string): HTMLElement {
    const line = document.createElement("p");
    line.className = speaker;
    line.textContent = text;
    chat.waiting.before(line);
    return line;
  }

  /** Move to a phase, show it, with an optional status line. */
  function enter(phase: Phase, status = ""): void {
    state.phase = phase;
    chat.status.textContent = status;
    render();
    // Scroll last, so the waiting mark stays in view too.
    chat.lines.scrollTop = chat.lines.scrollHeight;
  }

  /** Start over with only the opening line. */
  function startFresh(): void {
    for (const line of chat.lines.querySelectorAll(".creature, .visitor")) {
      line.remove();
    }
    chat.form.reset();
    state.turns = [opening];
    state.draft = null;
    enter("talking");
  }

  /** Put the keyboard focus where the phase expects the visitor. */
  function focusPhase(): void {
    const places: Record<Phase, HTMLElement> = {
      talking: chat.line,
      waiting: chat.line,
      drafted: chat.sendNote,
      sending: chat.sendNote,
      sent: chat.close,
      form: chat.firstField,
      posting: chat.close,
    };
    places[state.phase].focus();
  }

  /** Swell the cloud, then fade the chat in and focus it. */
  async function open(): Promise<void> {
    botCheck.prepare();
    chat.cloud.dataset.state = "open";
    await settle(chat.frame);
    if (chat.cloud.dataset.state === "open") {
      focusPhase();
    }
  }

  /** Thin the cloud away and give the bottle the focus. */
  async function close(): Promise<void> {
    chat.cloud.dataset.state = "thinning";
    chat.bottle.focus();
    await settle(chat.cloud);
    if (chat.cloud.dataset.state !== "thinning") {
      return;
    }
    chat.cloud.dataset.state = "shut";
    if (state.phase === "sent") {
      startFresh();
    }
  }

  /** Ask a route, turning a thrown failure into a failed outcome. */
  async function ask<Outcome>(request: (token: string) => Promise<Outcome>): Promise<Outcome | { kind: "failed" }> {
    try {
      return await request(await botCheck.token());
    } catch (failure) {
      console.error("The contact request failed.", failure);
      return { kind: "failed" };
    }
  }

  /** Return the unanswered line to the place to type, to try again. */
  function takeBack(visitorLine: HTMLElement, status: string): void {
    const unsent = state.turns.pop();
    visitorLine.remove();
    chat.line.value = unsent?.words ?? "";
    // A draft on show keeps its buttons.
    enter(state.draft ? "drafted" : "talking", status);
  }

  /** Return where a reply leaves the chat. */
  function phaseAfter(draft: Draft | null): Phase {
    if (draft) {
      return "drafted";
    }
    return chatIsFull(state.turns) ? "form" : "talking";
  }

  /** Take the creature's answer to the visitor's last line. */
  function hear(outcome: ReplyOutcome, visitorLine: HTMLElement): void {
    if (outcome.kind === "too-fast" || outcome.kind === "failed") {
      takeBack(visitorLine, outcome.kind === "too-fast" ? words.tooFast : words.failed);
      return;
    }
    if (outcome.kind === "reply") {
      state.turns.push({ speaker: "creature", words: outcome.words, ...(outcome.draft ? { draft: outcome.draft } : {}) });
      say("creature", outcome.words);
      state.draft = outcome.draft;
      enter(phaseAfter(outcome.draft));
    } else {
      openForm();
    }
    focusPhase();
  }

  /** Send the visitor's line and wait for the creature. */
  async function talk(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const text = chat.line.value.trim();
    if (state.phase !== "talking" || text === "") {
      return;
    }
    state.turns.push({ speaker: "visitor", words: text });
    const visitorLine = say("visitor", text);
    chat.line.value = "";
    enter("waiting");
    hear(await ask((token) => askReply(state.turns, token)), visitorLine);
  }

  /** Copy a draft into the form, for changing by hand. */
  function fillForm(draft: Draft): void {
    for (const field of DRAFT_FIELDS) {
      const place = chat.form.elements.namedItem(field);
      if (!(place instanceof HTMLInputElement || place instanceof HTMLTextAreaElement)) {
        throw new Error(`The form lacks its ${field} field.`);
      }
      place.value = draft[field];
    }
  }

  /** Show the form, holding the draft on show if there is one. */
  function openForm(): void {
    if (state.draft) {
      fillForm(state.draft);
    }
    enter("form");
  }

  /** Send a draft; on failure, return to where the visitor was. */
  async function carry(draft: Draft, during: Phase, after: Phase): Promise<void> {
    enter(during);
    const outcome: SendOutcome = await ask((token) => sendDraft(draft, token));
    if (outcome.kind !== "sent") {
      enter(after, outcome.kind === "too-fast" ? words.tooFast : words.failed);
      return;
    }
    state.draft = null;
    enter("sent");
    say("creature", words.sent);
    focusPhase();
  }

  chat.bottle.addEventListener("click", (event) => {
    event.preventDefault();
    void open();
  });
  chat.close.addEventListener("click", () => void close());
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && chat.cloud.dataset.state === "open") {
      void close();
    }
  });
  chat.entry.addEventListener("submit", (event) => void talk(event));
  chat.sendNote.addEventListener("click", () => {
    if (state.draft && state.phase === "drafted") {
      void carry(state.draft, "sending", "drafted");
    }
  });
  chat.changeNote.addEventListener("click", () => {
    if (state.phase !== "drafted") {
      return;
    }
    if (chatIsFull(state.turns)) {
      openForm();
    } else {
      enter("talking");
    }
    focusPhase();
  });
  chat.form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (state.phase !== "form") {
      return;
    }
    const fields = new FormData(chat.form);
    const typed = DRAFT_FIELDS.map((field) => [field, String(fields.get(field) ?? "").trim()]);
    void carry(Object.fromEntries(typed) as Draft, "posting", "form");
  });
}

/** Read the status lines the page printed on the cloud. */
function readWords(cloud: SVGGElement): { tooFast: string; failed: string; sent: string; changeHint: string } {
  const { tooFast, failed, sent, changeHint } = cloud.dataset;
  if (tooFast === undefined || failed === undefined || sent === undefined || changeHint === undefined) {
    throw new Error(`The cloud ${cloud.id} lacks its status words.`);
  }
  return { tooFast, failed, sent, changeHint };
}
