import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createLlmClient } from "./llm-client";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("falls back deterministically when the API key is missing or placeholder", async () => {
  const client = createLlmClient("gemini", "", "replace-me");

  const completion = await client.complete({
    systemPrompt: "System prompt",
    userPrompt: "First line\nSecond line",
    model: "gemini-2.0-flash"
  });

  assert.equal(completion.provider, "gemini-fallback");
  assert.equal(completion.model, "gemini-2.0-flash");
  assert.match(completion.text, /Local preview generated without an external LLM\./);
  assert.match(completion.text, /Prompt summary: First line Second line/);
});

test("calls the Gemini generateContent endpoint when a real key is present", async () => {
  const calls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];

  globalThis.fetch = (async (input, init) => {
    calls.push({ input, init });

    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: " Gemini says hi " }]
            }
          }
        ]
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json"
        }
      }
    );
  }) as typeof fetch;

  const client = createLlmClient("gemini", "", "real-gemini-key");
  const completion = await client.complete({
    systemPrompt: "You are a writer.",
    userPrompt: "Write a concise follow-up.",
    model: "gemini-2.0-flash",
    temperature: 0.4
  });

  assert.equal(calls.length, 1);
  assert.equal(
    String(calls[0]?.input),
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=real-gemini-key"
  );

  const body = JSON.parse(String(calls[0]?.init?.body ?? "{}")) as {
    systemInstruction: { parts: Array<{ text: string }> };
    contents: Array<{ role: string; parts: Array<{ text: string }> }>;
    generationConfig: { temperature: number };
  };

  assert.deepEqual(body.systemInstruction.parts, [{ text: "You are a writer." }]);
  assert.deepEqual(body.contents, [
    {
      role: "user",
      parts: [{ text: "Write a concise follow-up." }]
    }
  ]);
  assert.equal(body.generationConfig.temperature, 0.4);
  assert.equal(completion.provider, "gemini");
  assert.equal(completion.model, "gemini-2.0-flash");
  assert.equal(completion.text, "Gemini says hi");
});
