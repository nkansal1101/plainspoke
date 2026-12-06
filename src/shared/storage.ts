// chrome.storage.local ke upar do chhote functions.
// Data sirf is laptop ke Chrome profile mein rehta hai.

import { PROVIDERS, SECTIONS } from "./types";
import type { Interview, ProviderId, SectionId, Settings, StoryBank, StoryItem } from "./types";

function defaultSettings(): Settings {
  const empty = { apiKey: "", model: "", url: "" };
  return {
    active: "openai", // zyada tar logon ke paas OpenAI ya Gemini ki key hoti hai
    providers: {
      openai: { ...empty },
      gemini: { ...empty },
      hostinger: { ...empty },
      portkey: { ...empty },
      litellm: { ...empty },
    },
  };
}

export async function getSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.local.get("settings");
  const def = defaultSettings();
  if (!settings) return def;
  const saved = settings as Partial<Settings>;
  // Default + saved ko milao, taaki naya provider judne par purani settings na tootein
  return {
    active: saved.active ?? def.active,
    providers: { ...def.providers, ...saved.providers },
  };
}

export async function saveSettings(s: Settings): Promise<void> {
  await chrome.storage.local.set({ settings: s });
}

// ---- Story Bank ----

export function emptyStoryBank(): StoryBank {
  const sections = {} as Record<SectionId, StoryItem[]>;
  for (const s of SECTIONS) sections[s.id] = [];
  return { sections, cvName: "", cvText: "", updatedAt: "" };
}

export async function getStoryBank(): Promise<StoryBank> {
  const { storyBank } = await chrome.storage.local.get("storyBank");
  const empty = emptyStoryBank();
  if (!storyBank) return empty;
  const saved = storyBank as StoryBank;
  // Naya section judne par bhi purana data na toote
  return { ...empty, ...saved, sections: { ...empty.sections, ...saved.sections } };
}

export async function saveStoryBank(bank: StoryBank): Promise<StoryBank> {
  const updated = { ...bank, updatedAt: new Date().toISOString() };
  await chrome.storage.local.set({ storyBank: updated });
  return updated;
}

// ---- Interview (chat) ----

export async function getInterview(): Promise<Interview> {
  const { interview } = await chrome.storage.local.get("interview");
  return (interview as Interview) ?? { turns: [], summary: "" };
}

export async function saveInterview(iv: Interview): Promise<void> {
  await chrome.storage.local.set({ interview: iv });
}

// Naya interview shuru (Story Bank par koi asar nahi)
export async function resetInterview(): Promise<void> {
  await chrome.storage.local.remove("interview");
}

// Is provider ki zaroori cheezein bhari hain? (key + model; LiteLLM mein key ki jagah URL)
export function providerReady(settings: Settings, id: ProviderId): boolean {
  const cfg = settings.providers[id];
  const needsUrl = PROVIDERS.find((p) => p.id === id)?.needsUrl;
  return Boolean(cfg.model && (needsUrl ? cfg.url : cfg.apiKey));
}
