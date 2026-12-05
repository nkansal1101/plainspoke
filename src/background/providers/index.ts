// Settings dekh kar sahi provider class ka object banata hai.
// Naya provider jodna ho: uski class banao, CLASSES mein ek line jodo,
// aur types.ts mein ProviderId + PROVIDERS mein naam jodo.

import { PROVIDERS } from "../../shared/types";
import type { ProviderConfig, ProviderId, Settings } from "../../shared/types";
import { BaseProvider } from "./base";
import { GeminiProvider } from "./gemini";
import { HostingerProvider } from "./hostinger";
import { LiteLLMProvider } from "./litellm";
import { OpenAIProvider } from "./openai";
import { PortkeyProvider } from "./portkey";

type ProviderClass = new (config: ProviderConfig, label: string) => BaseProvider;

// Record<ProviderId, ...> ki wajah se koi provider chhoota to TypeScript error dega
const CLASSES: Record<ProviderId, ProviderClass> = {
  openai: OpenAIProvider,
  gemini: GeminiProvider,
  hostinger: HostingerProvider,
  portkey: PortkeyProvider,
  litellm: LiteLLMProvider,
};

export function createProvider(settings: Settings): BaseProvider {
  const id = settings.active;
  const label = PROVIDERS.find((p) => p.id === id)?.label ?? id;
  const ProviderClass = CLASSES[id];
  return new ProviderClass(settings.providers[id], label);
}
