import type { AnthropicResponse, CreateMessageRequest, Transport } from "./types.ts";
import { postJson } from "./http.ts";

export interface HttpTransportOptions {
  apiKey: string;
  baseUrl: string;
  anthropicVersion: string;
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  sleep?: (ms: number) => Promise<void>;
}

// Claude models that take `output_config.effort`: every 5.x and later, Opus 4.5 and later, Sonnet 4.6.
// Older ones (reachable through CHIME_MODEL / CHIME_TIER_*) answer it with a 400.
const TAKES_EFFORT = /^claude-(?:[a-z]+-[5-9](?!\d)|opus-4-[5-8](?!\d)|sonnet-4-6(?!\d))/;

export function takesEffort(model: string): boolean {
  return TAKES_EFFORT.test(model);
}

// Raw Anthropic Messages API client over the global fetch — no SDK.
export function createHttpTransport(opts: HttpTransportOptions): Transport {
  return {
    async createMessage(req: CreateMessageRequest): Promise<AnthropicResponse> {
      return postJson<AnthropicResponse>({
        url: opts.baseUrl,
        headers: {
          "content-type": "application/json",
          "x-api-key": opts.apiKey,
          "anthropic-version": opts.anthropicVersion,
        },
        body: takesEffort(req.model) ? { ...req, output_config: { effort: "medium" } } : req,
        fetchImpl: opts.fetchImpl,
        maxRetries: opts.maxRetries,
        sleep: opts.sleep,
      });
    },
  };
}
