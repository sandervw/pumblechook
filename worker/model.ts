import { briefFor, readReply, type Reply, type Turn } from "../core/contact/index.ts";

const COMPLETIONS_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL_TIMEOUT_MILLISECONDS = 20_000;
const OUTPUT_TOKENS = 600;

const DRAFT_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    company: { type: "string" },
    email: { type: "string" },
    body: { type: "string" },
  },
  required: ["name", "company", "email", "body"],
  additionalProperties: false,
};

const REPLY_FORMAT = {
  type: "json_schema",
  json_schema: {
    name: "creature_reply",
    strict: true,
    schema: {
      type: "object",
      properties: {
        words: { type: "string" },
        draft: { anyOf: [DRAFT_SCHEMA, { type: "null" }] },
      },
      required: ["words", "draft"],
      additionalProperties: false,
    },
  },
};

/** Turn one chat turn into a chat-completions message. */
function messageFor(turn: Turn): { role: string; content: string } {
  if (turn.speaker === "visitor") {
    return { role: "user", content: turn.words };
  }
  return { role: "assistant", content: JSON.stringify({ words: turn.words, draft: turn.draft ?? null }) };
}

/** Ask the model for the creature's reply; throw when it cannot answer. */
export async function askModel(turns: readonly Turn[], key: string, model: string): Promise<Reply> {
  const response = await fetch(COMPLETIONS_URL, {
    method: "POST",
    headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: briefFor(turns) }, ...turns.map(messageFor)],
      response_format: REPLY_FORMAT,
      provider: { require_parameters: true },
      max_tokens: OUTPUT_TOKENS,
    }),
    signal: AbortSignal.timeout(MODEL_TIMEOUT_MILLISECONDS),
  });
  if (!response.ok) {
    throw new Error(`The model answered ${response.status}`);
  }
  const completion = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
  const content = completion.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("The model's answer holds no message content");
  }
  const reply = readReply(content);
  if (Array.isArray(reply)) {
    throw new Error(`The model's answer breaks a rule: ${reply.map((broken) => broken.rule).join("; ")}`);
  }
  return reply;
}
