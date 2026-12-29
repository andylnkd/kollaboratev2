/**
 * Model-Routed LLM Helper with Hard Daily Call Cap.
 *
 * Supports 3 explicit tiers so macro/micro experiments can measure conversion lift
 * against actual model cost:
 *   - "deterministic": $0.00 — skips LLM completely
 *   - "fast_open":     pennies/100 entities — open-source / flash model via OpenRouter (or gpt-4o-mini)
 *   - "reasoning":     targeted frontier model strictly where persuasion/depth pays off
 *
 * Returns null gracefully when unconfigured or when the daily cap is reached.
 */

export type LlmTier = "deterministic" | "fast_open" | "reasoning";

export interface LlmCallMeta {
  tier: LlmTier;
  provider: "openrouter" | "openai" | "anthropic" | "none";
  model: string;
  estCostUsdCents: number; // in hundredths of a dollar (e.g., 1 = $0.01, 0 = <$0.005)
  capped: boolean;
}

interface LlmJsonOptions {
  system: string;
  prompt: string;
  maxTokens?: number;
  tier?: LlmTier;
}

interface DailyUsageBucket {
  dateKey: string;
  calls: number;
  estCostUsdCents: number;
}

declare global {
  var __kollaborateLlmUsage: DailyUsageBucket | undefined;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDailyLlmCap(): number {
  const raw = Number(process.env.LLM_DAILY_MAX_CALLS || "200");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 200;
}

function getBucket(): DailyUsageBucket {
  const today = getTodayKey();
  if (!globalThis.__kollaborateLlmUsage || globalThis.__kollaborateLlmUsage.dateKey !== today) {
    globalThis.__kollaborateLlmUsage = { dateKey: today, calls: 0, estCostUsdCents: 0 };
  }
  return globalThis.__kollaborateLlmUsage;
}

export interface LlmUsageStats {
  dateKey: string;
  callsToday: number;
  dailyCap: number;
  remaining: number;
  estCostUsdCentsToday: number;
  provider: "openrouter" | "openai" | "anthropic" | null;
  fastModel: string;
  reasoningModel: string;
}

export function getLlmUsageStats(): LlmUsageStats {
  const bucket = getBucket();
  const dailyCap = getDailyLlmCap();
  const provider = getConfiguredLlmProvider();
  const fastModel = provider
    ? resolveModelForTier(provider, "fast_open").model
    : process.env.LLM_MODEL_FAST?.trim() || "meta-llama/llama-3.3-70b-instruct";
  const reasoningModel = provider
    ? resolveModelForTier(provider, "reasoning").model
    : process.env.LLM_MODEL_REASONING?.trim() || "anthropic/claude-3.5-sonnet";
  return {
    dateKey: bucket.dateKey,
    callsToday: bucket.calls,
    dailyCap,
    remaining: Math.max(0, dailyCap - bucket.calls),
    estCostUsdCentsToday: bucket.estCostUsdCents,
    provider,
    fastModel,
    reasoningModel,
  };
}

export function getConfiguredLlmProvider(): "openrouter" | "openai" | "anthropic" | null {
  if (process.env.OPENROUTER_API_KEY?.trim()) return "openrouter";
  if (process.env.OPENAI_API_KEY?.trim()) return "openai";
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  return null;
}

function resolveModelForTier(
  provider: "openrouter" | "openai" | "anthropic",
  tier: Exclude<LlmTier, "deterministic">
): { model: string; estCostCents: number } {
  if (provider === "openrouter") {
    if (tier === "reasoning") {
      return {
        model:
          process.env.LLM_MODEL_REASONING?.trim() ||
          process.env.LLM_MODEL?.trim() ||
          "anthropic/claude-3.5-sonnet",
        estCostCents: 2,
      };
    }
    return {
      model:
        process.env.LLM_MODEL_FAST?.trim() ||
        process.env.LLM_MODEL?.trim() ||
        "google/gemini-2.5-flash",
      estCostCents: 0,
    };
  }

  if (provider === "openai") {
    if (tier === "reasoning") {
      return {
        model: process.env.LLM_MODEL_REASONING?.trim() || process.env.LLM_MODEL?.trim() || "gpt-4o",
        estCostCents: 2,
      };
    }
    return {
      model: process.env.LLM_MODEL_FAST?.trim() || process.env.LLM_MODEL?.trim() || "gpt-4o-mini",
      estCostCents: 0,
    };
  }

  // Anthropic
  if (tier === "reasoning") {
    return {
      model:
        process.env.LLM_MODEL_REASONING?.trim() ||
        process.env.LLM_MODEL?.trim() ||
        "claude-3-5-sonnet-latest",
      estCostCents: 2,
    };
  }
  return {
    model:
      process.env.LLM_MODEL_FAST?.trim() ||
      process.env.LLM_MODEL?.trim() ||
      "claude-3-5-haiku-latest",
    estCostCents: 1,
  };
}

export async function generateLlmJsonWithMeta<T>({
  system,
  prompt,
  maxTokens = 1400,
  tier = "fast_open",
}: LlmJsonOptions): Promise<{ data: T | null; meta: LlmCallMeta }> {
  if (tier === "deterministic") {
    return {
      data: null,
      meta: {
        tier: "deterministic",
        provider: "none",
        model: "deterministic",
        estCostUsdCents: 0,
        capped: false,
      },
    };
  }

  const provider = getConfiguredLlmProvider();
  if (!provider) {
    return {
      data: null,
      meta: {
        tier,
        provider: "none",
        model: "unconfigured",
        estCostUsdCents: 0,
        capped: false,
      },
    };
  }

  const bucket = getBucket();
  if (bucket.calls >= getDailyLlmCap()) {
    console.warn(`[LLM_CAP_REACHED] Daily cap of ${getDailyLlmCap()} calls reached.`);
    return {
      data: null,
      meta: {
        tier,
        provider,
        model: "capped",
        estCostUsdCents: 0,
        capped: true,
      },
    };
  }

  const { model, estCostCents } = resolveModelForTier(provider, tier);
  bucket.calls += 1;
  bucket.estCostUsdCents += estCostCents;

  try {
    if (provider === "openrouter" || provider === "openai") {
      const isOpenRouter = provider === "openrouter";
      const apiKey = isOpenRouter
        ? process.env.OPENROUTER_API_KEY!.trim()
        : process.env.OPENAI_API_KEY!.trim();
      const endpoint = isOpenRouter
        ? "https://openrouter.ai/api/v1/chat/completions"
        : "https://api.openai.com/v1/chat/completions";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          ...(isOpenRouter
            ? { "HTTP-Referer": "https://kollaborate.co", "X-Title": "Kollaborate" }
            : {}),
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

      if (!res.ok) {
        return {
          data: null,
          meta: { tier, provider, model, estCostUsdCents: estCostCents, capped: false },
        };
      }
      const json = await res.json();
      const raw = json?.choices?.[0]?.message?.content;
      if (!raw || typeof raw !== "string") {
        return {
          data: null,
          meta: { tier, provider, model, estCostUsdCents: estCostCents, capped: false },
        };
      }
      return {
        data: JSON.parse(raw) as T,
        meta: { tier, provider, model, estCostUsdCents: estCostCents, capped: false },
      };
    }

    // Anthropic Messages API
    const apiKey = process.env.ANTHROPIC_API_KEY!.trim();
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

    if (!res.ok) {
      return {
        data: null,
        meta: { tier, provider, model, estCostUsdCents: estCostCents, capped: false },
      };
    }
    const json = await res.json();
    const raw = json?.content?.[0]?.text;
    if (!raw || typeof raw !== "string") {
      return {
        data: null,
        meta: { tier, provider, model, estCostUsdCents: estCostCents, capped: false },
      };
    }
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    return {
      data: JSON.parse(cleaned) as T,
      meta: { tier, provider, model, estCostUsdCents: estCostCents, capped: false },
    };
  } catch (err) {
    console.error("[LLM_ERROR]", err);
    return {
      data: null,
      meta: { tier, provider, model, estCostUsdCents: estCostCents, capped: false },
    };
  }
}

export async function generateLlmJson<T>(options: LlmJsonOptions): Promise<T | null> {
  const { data } = await generateLlmJsonWithMeta<T>(options);
  return data;
}
