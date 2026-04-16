import { nowIso } from "./time";

export type LlmCompletionRequest = {
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  temperature?: number;
};

export type LlmCompletionResponse = {
  text: string;
  model: string;
  createdAt: string;
  provider: string;
};

const OPENAI_DEFAULT_BASE_URL = "https://api.openai.com/v1";
const GEMINI_DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const OPENAI_DEFAULT_MODEL = "gpt-5.4-mini";
const GEMINI_DEFAULT_MODEL = "gemini-2.0-flash";

function normalizeProvider(provider: string) {
  return provider.trim().toLowerCase();
}

function hasRealApiKey(apiKey: string) {
  const normalized = apiKey.trim();

  if (!normalized) {
    return false;
  }

  return !["replace-me", "changeme", "your-key-here", "todo"].includes(normalized.toLowerCase());
}

function extractResponseText(payload: unknown): string {
  if (!payload || typeof payload !== "object") {
    return "";
  }

  const candidate = payload as {
    output_text?: unknown;
    output?: Array<{
      content?: Array<{
        text?: string;
        output_text?: string;
      }>;
    }>;
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
        }>;
      };
    }>;
  };

  if (typeof candidate.output_text === "string" && candidate.output_text.trim()) {
    return candidate.output_text.trim();
  }

  const segments: string[] = [];

  for (const item of candidate.output ?? []) {
    for (const part of item.content ?? []) {
      if (typeof part.text === "string" && part.text.trim()) {
        segments.push(part.text.trim());
      }

      if (typeof part.output_text === "string" && part.output_text.trim()) {
        segments.push(part.output_text.trim());
      }
    }
  }

  for (const candidateItem of candidate.candidates ?? []) {
    for (const part of candidateItem.content?.parts ?? []) {
      if (typeof part.text === "string" && part.text.trim()) {
        segments.push(part.text.trim());
      }
    }
  }

  return segments.join("\n").trim();
}

function summarizePrompt(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 6)
    .join(" ");
}

function buildFallbackText(request: LlmCompletionRequest) {
  const model = request.model ?? "local-preview";
  const summary = summarizePrompt(request.userPrompt);

  return [
    "Local preview generated without an external LLM.",
    `Model: ${model}`,
    summary ? `Prompt summary: ${summary}` : null,
    "",
    "Draft:",
    "Use the campaign context, lead context, and knowledge assets to write a concise personalized message.",
    "Keep claims grounded in the supplied context and finish with a clear next step."
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function resolveProviderConfig(provider: string, baseUrl: string, model: string) {
  const normalizedProvider = normalizeProvider(provider) || "openai";
  const trimmedBaseUrl = baseUrl.trim();
  const trimmedModel = model.trim();

  if (normalizedProvider === "gemini") {
    return {
      providerName: "gemini",
      baseUrl: trimmedBaseUrl || GEMINI_DEFAULT_BASE_URL,
      model: trimmedModel || GEMINI_DEFAULT_MODEL
    };
  }

  return {
    providerName: normalizedProvider,
    baseUrl: trimmedBaseUrl || OPENAI_DEFAULT_BASE_URL,
    model: trimmedModel || OPENAI_DEFAULT_MODEL
  };
}

async function callOpenAiResponses(
  provider: string,
  baseUrl: string,
  apiKey: string,
  request: LlmCompletionRequest,
  model: string
): Promise<LlmCompletionResponse> {
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/responses`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "system",
          content: request.systemPrompt
        },
        {
          role: "user",
          content: request.userPrompt
        }
      ],
      temperature: request.temperature ?? 0.2
    })
  });

  if (!response.ok) {
    throw new Error(`LLM request failed with status ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  const text = extractResponseText(payload) || buildFallbackText(request);

  return {
    text,
    model,
    createdAt: nowIso(),
    provider
  };
}

async function callGeminiGenerateContent(
  provider: string,
  baseUrl: string,
  apiKey: string,
  request: LlmCompletionRequest,
  model: string
): Promise<LlmCompletionResponse> {
  const response = await fetch(
    `${baseUrl.replace(/\/$/, "")}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: request.systemPrompt }]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: request.userPrompt }]
          }
        ],
        generationConfig: {
          temperature: request.temperature ?? 0.2
        }
      })
    }
  );

  if (!response.ok) {
    throw new Error(`LLM request failed with status ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  const text = extractResponseText(payload) || buildFallbackText(request);

  return {
    text,
    model,
    createdAt: nowIso(),
    provider
  };
}

export function createLlmClient(provider: string, baseUrl: string, apiKey: string) {
  return {
    async complete(request: LlmCompletionRequest): Promise<LlmCompletionResponse> {
      const providerConfig = resolveProviderConfig(provider, baseUrl, request.model ?? "");

      if (!hasRealApiKey(apiKey)) {
        return {
          text: buildFallbackText(request),
          model: providerConfig.model,
          createdAt: nowIso(),
          provider: `${providerConfig.providerName}-fallback`
        };
      }

      try {
        if (providerConfig.providerName === "gemini") {
          return await callGeminiGenerateContent(
            providerConfig.providerName,
            providerConfig.baseUrl,
            apiKey.trim(),
            request,
            providerConfig.model
          );
        }

        return await callOpenAiResponses(
          providerConfig.providerName,
          providerConfig.baseUrl,
          apiKey.trim(),
          request,
          providerConfig.model
        );
      } catch {
        return {
          text: buildFallbackText(request),
          model: providerConfig.model,
          createdAt: nowIso(),
          provider: `${providerConfig.providerName}-fallback`
        };
      }
    }
  };
}
