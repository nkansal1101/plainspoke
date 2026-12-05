// Saare providers ki "maa" class. Jo kaam teeno mein same hai, wo yahan ek baar.
// Har provider (Hostinger, Portkey, LiteLLM) sirf url() aur headers() khud likhta hai.

import type { ChatMessage, ProviderConfig } from "../../shared/types";

export abstract class BaseProvider {
  constructor(
    protected config: ProviderConfig,
    readonly label: string, // jaise "Portkey", error messages ke liye
  ) {}

  // Har provider ko ye dono khud batane honge
  protected abstract url(): string;
  protected abstract headers(): Record<string, string>;

  // Default request body. Kisi provider ko alag chahiye to wo override kare.
  protected body(messages: ChatMessage[]): object {
    return { model: this.config.model, messages };
  }

  // Call se pehle check. null = sab theek, warna error ka message.
  validate(): string | null {
    if (!this.config.apiKey) return `Enter your ${this.label} API key`;
    if (!this.config.model) return `Enter a ${this.label} model name`;
    return null;
  }

  async chat(messages: ChatMessage[]): Promise<string> {
    const problem = this.validate();
    if (problem) throw new Error(problem);

    const res = await fetch(this.url(), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...this.headers() },
      body: JSON.stringify(this.body(messages)),
      signal: AbortSignal.timeout(60_000), // 60 sec mein jawab nahi to cancel
    });

    const raw = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${raw.slice(0, 300)}`);

    let data: any;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error("The response was not JSON");
    }

    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) throw new Error("The model returned an empty reply");
    return text.trim();
  }
}
