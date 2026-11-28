/**
 * Unified lightweight LLM helper supporting OpenRouter, OpenAI, and Anthropic.
 * Returns null if no API key is configured so callers can fall back gracefully
 * during local evaluation without breaking any workflow.
 */

interface LlmJsonOptions {
  system: string;
  prompt: string;
  maxTokens?: number;
}

export function getConfiguredLlmProvider(): "openrouter" | "openai" | "anthropic" | null {
  if (process.env.OPENROUTER_API_KEY?.trim()) return "openrouter";
  if (process.env.OPENAI_API_KEY?.trim()) return "openai";
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  return null;
}

export async function generateLlmJson<T>({
  system,
  prompt,
  maxTokens = 1400,
}: LlmJsonOptions): Promise<T | null> {
  const provider = getConfiguredLlmProvider();
  if (!provider) return null;

  try {
    if (provider === "openrouter" || provider === "openai") {
      const isOpenRouter = provider === "openrouter";
      const apiKey = isOpenRouter
        ? process.env.OPENROUTER_API_KEY!.trim()
        : process.env.OPENAI_API_KEY!.trim();
      const endpoint = isOpenRouter
        ? "https://openrouter.ai/api/v1/chat/completions"
        : "https://api.openai.com/v1/chat/completions";
      const model =
        process.env.LLM_MODEL?.trim() ||
        (isOpenRouter ? "openai/gpt-4o-mini" : "gpt-4o-mini");

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          ...(isOpenRouter ? { "HTTP-Referer": "https://kollaborate.co", "X-Title": "Kollaborate" } : {}),
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt },
          ],
        }),
      });

      if (!res.ok) return null;
      const data = await res.json();
      const raw = data?.choices?.[0]?.message?.content;
      if (!raw || typeof raw !== "string") return null;
      return JSON.parse(raw) as T;
    }

    // Anthropic Messages API
    const apiKey = process.env.ANTHROPIC_API_KEY!.trim();
    const model = process.env.LLM_MODEL?.trim() || "claude-3-5-sonnet-latest";
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature: 0.3,
        system: `${system}\nReturn strictly valid JSON only with no markdown fences.`,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const raw = data?.content?.[0]?.text;
    if (!raw || typeof raw !== "string") return null;
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    return JSON.parse(cleaned) as T;
  } catch (err) {
    console.error("[LLM_ERROR]", err);
    return null;
  }
}
