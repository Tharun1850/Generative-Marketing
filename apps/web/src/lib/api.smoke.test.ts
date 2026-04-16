import { strict as assert } from "node:assert";
import { test } from "node:test";
import { ApiError, getJsonOrFallback, requestJson } from "./api";

type FetchLike = typeof globalThis.fetch;

async function withFetchMock<T>(mock: FetchLike, run: () => Promise<T>) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;

  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("requestJson normalizes the path and applies the default JSON content type", async () => {
  const calls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];

  await withFetchMock(async (input, init) => {
    calls.push({ input, init });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }, async () => {
    const response = await requestJson<{ ok: boolean }>("status", {
      method: "POST"
    });

    assert.deepEqual(response, { ok: true });
  });

  assert.equal(calls.length, 1);
  assert.equal(String(calls[0].input), "http://localhost:3000/status");
  assert.equal(calls[0].init?.method, "POST");
  assert.equal((calls[0].init?.headers as Headers | undefined)?.get("Content-Type"), "application/json");
});

test("requestJson throws a typed ApiError when the response fails", async () => {
  await withFetchMock(async () => {
    return new Response(JSON.stringify({ message: "Boom" }), {
      status: 400,
      statusText: "Bad Request",
      headers: {
        "Content-Type": "application/json"
      }
    });
  }, async () => {
    await assert.rejects(
      async () => requestJson("broken"),
      (error: unknown) => {
        assert.ok(error instanceof ApiError);
        const apiError = error as ApiError;
        assert.equal(apiError.status, 400);
        assert.equal(apiError.message, "Boom");
        return true;
      }
    );
  });
});

test("getJsonOrFallback falls back when the API returns an empty payload", async () => {
  const result = await withFetchMock(async () => {
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }, async () =>
    getJsonOrFallback("/campaigns", ["fallback"], {
      shouldUseFallback: (value) => Array.isArray(value) && value.length === 0
    })
  );

  assert.equal(result.source, "fallback");
  assert.deepEqual(result.data, ["fallback"]);
  assert.equal(result.error, undefined);
});

test("getJsonOrFallback returns fallback data and captures API errors", async () => {
  const result = await withFetchMock(async () => {
    throw new Error("offline");
  }, async () =>
    getJsonOrFallback("/campaigns", ["fallback"])
  );

  assert.equal(result.source, "fallback");
  assert.deepEqual(result.data, ["fallback"]);
  assert.equal(result.error, "offline");
});
