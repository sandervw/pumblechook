import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import worker, { type Environment } from "../../worker/index.ts";

const DRAFT = {
  name: "Ada Lovelace",
  company: "Analytical Engines",
  email: "ada@example.com",
  body: "I would like to talk about a website for our engine.",
};

const CHAT = [
  { speaker: "creature", words: "Need to get in touch with Sander?" },
  { speaker: "visitor", words: "Yes. I am Ada." },
];

const REAL_FETCH = globalThis.fetch;

interface Outbound {
  readonly url: string;
  readonly body: Record<string, unknown>;
}

/** Stub outbound fetch: siteverify and the model answer as given. */
function stubOutbound(botCheck: "passes" | "fails", modelAnswer: () => Response): Outbound[] {
  const calls: Outbound[] = [];
  globalThis.fetch = async (input: RequestInfo | URL, options?: RequestInit): Promise<Response> => {
    const url = String(input);
    calls.push({ url, body: JSON.parse(String(options?.body)) as Record<string, unknown> });
    if (url.includes("siteverify")) {
      return Response.json({ success: botCheck === "passes" });
    }
    return modelAnswer();
  };
  return calls;
}

/** Wrap model content the way chat completions return it. */
function completion(content: unknown): Response {
  return Response.json({ choices: [{ message: { content: JSON.stringify(content) } }] });
}

/** Build a stand-in environment that records sent mail. */
function environmentWith(rateLimit: "open" | "spent", sent: unknown[]): Environment {
  const limiter = { limit: async (): Promise<{ success: boolean }> => ({ success: rateLimit === "open" }) };
  return {
    REPLY_LIMIT: limiter,
    SEND_LIMIT: limiter,
    EMAIL: { send: async (message): Promise<unknown> => sent.push(message) },
    MODEL: "test/model",
    SENDER: "contact@pumblechook.com",
    OPENROUTER_KEY: "test-key",
    TURNSTILE_SECRET: "test-secret",
    OWNER_INBOX: "owner@example.com",
  };
}

/** Post a JSON body to a contact route. */
function post(path: string, body: unknown): Request {
  return new Request(`https://pumblechook.com${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.7" },
    body: JSON.stringify(body),
  });
}

afterEach(() => {
  globalThis.fetch = REAL_FETCH;
});

test("a chat gets the creature's plain reply", async () => {
  const calls = stubOutbound("passes", () => completion({ words: "And your company?", draft: null }));

  const response = await worker.fetch(post("/api/contact/reply", { turns: CHAT, token: "t" }), environmentWith("open", []));

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { words: "And your company?", draft: null });
  const modelCall = calls.find((call) => call.url.includes("openrouter"));
  assert.equal((modelCall?.body.messages as { role: string }[]).map((message) => message.role).join(","), "system,assistant,user");
});

test("a chat gets a reply with a draft", async () => {
  stubOutbound("passes", () => completion({ words: "Read it.", draft: DRAFT }));

  const response = await worker.fetch(post("/api/contact/reply", { turns: CHAT, token: "t" }), environmentWith("open", []));

  assert.deepEqual(await response.json(), { words: "Read it.", draft: DRAFT });
});

test("a broken chat gets 400", async () => {
  stubOutbound("passes", () => completion({ words: "unused", draft: null }));

  const response = await worker.fetch(post("/api/contact/reply", { turns: [], token: "t" }), environmentWith("open", []));

  assert.equal(response.status, 400);
});

test("a failed bot check gets 403", async () => {
  stubOutbound("fails", () => completion({ words: "unused", draft: null }));

  const response = await worker.fetch(post("/api/contact/reply", { turns: CHAT, token: "t" }), environmentWith("open", []));

  assert.equal(response.status, 403);
});

test("a spent rate limit gets 429", async () => {
  stubOutbound("passes", () => completion({ words: "unused", draft: null }));

  const response = await worker.fetch(post("/api/contact/reply", { turns: CHAT, token: "t" }), environmentWith("spent", []));

  assert.equal(response.status, 429);
});

test("a failing model gets 503", async () => {
  stubOutbound("passes", () => new Response("spent", { status: 402 }));

  const response = await worker.fetch(post("/api/contact/reply", { turns: CHAT, token: "t" }), environmentWith("open", []));

  assert.equal(response.status, 503);
  assert.ok("error" in ((await response.json()) as object));
});

test("a model's failure reaches the visitor without its detail", async () => {
  stubOutbound("passes", () => new Response("secret upstream detail", { status: 402 }));

  const response = await worker.fetch(post("/api/contact/reply", { turns: CHAT, token: "t" }), environmentWith("open", []));

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "The creature cannot answer" });
});

test("an unreachable bot check gets 503", async () => {
  globalThis.fetch = async (): Promise<Response> => {
    throw new Error("network down");
  };

  const response = await worker.fetch(post("/api/contact/reply", { turns: CHAT, token: "t" }), environmentWith("open", []));

  assert.equal(response.status, 503);
});

test("a body past 32 KB gets 400", async () => {
  stubOutbound("passes", () => completion({ words: "Hm.", draft: null }));

  const response = await worker.fetch(post("/api/contact/reply", { turns: CHAT, token: "x".repeat(40_000) }), environmentWith("open", []));

  assert.equal(response.status, 400);
});

test("a mail failure gets 503", async () => {
  stubOutbound("passes", () => completion({ words: "Hm.", draft: null }));
  const environment = environmentWith("open", []);
  const failing = { ...environment, EMAIL: { send: async (): Promise<unknown> => Promise.reject(new Error("mail down")) } };

  const response = await worker.fetch(post("/api/contact/send", { draft: DRAFT, token: "t" }), failing);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "The letter cannot be sent" });
});

test("an IPv6 visitor is counted by 64-bit prefix", async () => {
  stubOutbound("passes", () => completion({ words: "Hm.", draft: null }));
  const keys: string[] = [];
  const limiter = { limit: async ({ key }: { key: string }): Promise<{ success: boolean }> => ({ success: keys.push(key) > 0 }) };
  const environment = { ...environmentWith("open", []), REPLY_LIMIT: limiter };
  const addresses = ["2001:db8:1:2:aaaa::1", "2001:db8:1:2::9", "2001::1:2:3:4:5:6", "2001:db8::1", "203.0.113.7"];

  for (const address of addresses) {
    const request = post("/api/contact/reply", { turns: CHAT, token: "t" });
    request.headers.set("CF-Connecting-IP", address);
    await worker.fetch(request, environment);
  }

  assert.deepEqual(keys, ["2001:db8:1:2", "2001:db8:1:2", "2001:0:1:2", "2001:db8:0:0", "203.0.113.7"]);
});

test("a send mails the letter to the owner with the visitor as Reply-To", async () => {
  stubOutbound("passes", () => completion({ words: "unused", draft: null }));
  const sent: unknown[] = [];

  const response = await worker.fetch(post("/api/contact/send", { draft: DRAFT, token: "t" }), environmentWith("open", sent));

  assert.deepEqual(await response.json(), { sent: true });
  assert.deepEqual(sent, [
    {
      from: "contact@pumblechook.com",
      to: "owner@example.com",
      subject: "Pumblechook: Ada Lovelace, Analytical Engines",
      text: [
        DRAFT.body,
        "",
        "Ada Lovelace, Analytical Engines",
        "ada@example.com",
        "Written by a visitor through the contact chat on pumblechook.com.",
      ].join("\n"),
      replyTo: "ada@example.com",
    },
  ]);
});

test("any other API path gets 404", async () => {
  const response = await worker.fetch(post("/api/contact/other", {}), environmentWith("open", []));

  assert.equal(response.status, 404);
});
