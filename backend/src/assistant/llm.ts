/**
 * Language-model providers. SoilSync works fully without one; with one, the
 * assistant writes richer answers and the daily brief, always from facts the
 * rule engines computed and sources from the knowledge pack (see answer.ts).
 *
 * Env:
 *   LLM_API_KEY   required to turn the model on (kept on the server, never sent to the browser)
 *   LLM_MODEL     e.g. gemini-2.5-flash, llama-3.3-70b-versatile, gpt-4o-mini, claude-haiku-4-5
 *   LLM_PROVIDER  openai (any OpenAI-compatible API, default) or anthropic
 *   LLM_BASE_URL  for openai-compatible, e.g.
 *     Gemini: https://generativelanguage.googleapis.com/v1beta/openai
 *     Groq:   https://api.groq.com/openai/v1
 *     OpenAI: https://api.openai.com/v1
 */
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CompleteInput {
  system: string;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
}

export interface LlmClient {
  readonly provider: 'openai' | 'anthropic';
  readonly model: string;
  /** Returns the model's text, or null on any failure or timeout. */
  complete(input: CompleteInput): Promise<string | null>;
}

const TIMEOUT_MS = 20000;

export function llmFromEnv(env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch): LlmClient | null {
  const apiKey = env.LLM_API_KEY;
  const model = env.LLM_MODEL;
  if (!apiKey || !model) return null;
  const provider = env.LLM_PROVIDER === 'anthropic' || (!env.LLM_PROVIDER && apiKey.startsWith('sk-ant-')) ? 'anthropic' : 'openai';
  if (provider === 'anthropic') return new AnthropicClient(apiKey, model, (env.LLM_BASE_URL ?? 'https://api.anthropic.com').replace(/\/$/, ''), fetchImpl);
  if (!env.LLM_BASE_URL) return null;
  return new OpenAiCompatibleClient(env.LLM_BASE_URL.replace(/\/$/, ''), apiKey, model, fetchImpl);
}

class OpenAiCompatibleClient implements LlmClient {
  readonly provider = 'openai' as const;
  constructor(private baseUrl: string, private apiKey: string, readonly model: string, private fetchImpl: typeof fetch) {}

  async complete({ system, messages, maxTokens = 700, temperature = 0.2 }: CompleteInput): Promise<string | null> {
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({ model: this.model, temperature, max_tokens: maxTokens, messages: [{ role: 'system', content: system }, ...messages] }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return null;
      const text = ((await res.json()) as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content;
      return typeof text === 'string' ? text : null;
    } catch {
      return null;
    }
  }
}

class AnthropicClient implements LlmClient {
  readonly provider = 'anthropic' as const;
  constructor(private apiKey: string, readonly model: string, private baseUrl: string, private fetchImpl: typeof fetch) {
    // Tolerate a base URL already ending in /v1 (e.g. the OpenAI-compat shape);
    // otherwise completions would POST to /v1/v1/messages.
    this.baseUrl = baseUrl.replace(/\/+$/, '').replace(/\/v1$/, '');
  }

  async complete({ system, messages, maxTokens = 700, temperature = 0.2 }: CompleteInput): Promise<string | null> {
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': this.apiKey, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: this.model, system, max_tokens: maxTokens, temperature, messages }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { content?: { type: string; text?: string }[] };
      const text = body.content?.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
      return text || null;
    } catch {
      return null;
    }
  }
}

// ── Guards applied to every model output ────────────────────────────────────

const toAscii = (s: string) => s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));

/** Every number in the output must already appear in the grounding text. */
export function numbersAreGrounded(output: string, grounding: string): boolean {
  const nums = (s: string) => new Set((toAscii(s).match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n))));
  const allowed = nums(grounding);
  return [...nums(output)].every((n) => allowed.has(n) || n === '1' || n === '2' || n === '3');
}

/** Pulls the first JSON object out of a model reply (models sometimes wrap it in ```json). */
export function parseJsonReply<T>(text: string | null): T | null {
  if (!text) return null;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
