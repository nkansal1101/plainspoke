// Data ka dhaancha. Side panel aur background dono isko use karte hain.

// ---- 1. Providers (sirf ye 3) ----
export type ProviderId = "hostinger" | "portkey" | "litellm";

export const PROVIDERS: { id: ProviderId; label: string; needsUrl: boolean }[] = [
  { id: "hostinger", label: "Hostinger AI Router", needsUrl: false },
  { id: "portkey", label: "Portkey", needsUrl: false },
  { id: "litellm", label: "LiteLLM", needsUrl: true }, // apna server, URL tum doge
];

// Har provider ki apni key, model aur (LiteLLM ke liye) URL
export interface ProviderConfig {
  apiKey: string;
  model: string; // jaise "qwen-3.8" ya Portkey ka model naam
  url: string; // sirf LiteLLM ke liye, baaki mein khaali
}

// Saari settings
export interface Settings {
  active: ProviderId; // abhi kaunsa provider use ho raha hai
  providers: Record<ProviderId, ProviderConfig>;
}

// ---- 2. Side panel <-> background ki baat-cheet ----
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type BgRequest =
  | { type: "chat"; messages: ChatMessage[] } // AI se jawab likhwao
  | { type: "test" }; // active provider check karo

export type BgResponse =
  | { ok: true; text: string }
  | { ok: false; error: string };
