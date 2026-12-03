// chrome.storage.local ke upar do chhote functions.
// Data sirf is laptop ke Chrome profile mein rehta hai.

import type { Settings } from "./types";

function defaultSettings(): Settings {
  const empty = { apiKey: "", model: "", url: "" };
  return {
    active: "hostinger",
    providers: {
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
