// Settings tab: provider, key, model, Save aur Test.
// Har provider ki settings alag save rehti hain; kaam sirf "in use" (saved active) wale se hota hai.
import { useEffect, useState } from "react";
import { getSettings, providerReady, saveSettings } from "../../shared/storage";
import { PROVIDERS } from "../../shared/types";
import type { BgResponse, ProviderConfig, ProviderId, Settings } from "../../shared/types";

type Status = { kind: "ok" | "error" | "info"; text: string; detail?: string } | null;

// Aam errors ko seedhi bhasha mein (poora error neeche chhote akshar mein rehta hai)
function plainError(error: string): string {
  if (/\b401\b|invalid api key|unauthorized|incorrect api key/i.test(error)) return "The API key is not valid.";
  if (/\b403\b/.test(error)) return "This key is not allowed to use this model.";
  if (/\b404\b|model.*not found|does not exist/i.test(error)) return "The model name was not found.";
  if (/\b429\b|rate limit|quota/i.test(error)) return "Rate limit or quota reached. Try again later.";
  if (/timeout|timed out|abort/i.test(error)) return "The provider did not respond in time.";
  if (/failed to fetch|network/i.test(error)) return "Could not reach the provider (check the URL or your internet).";
  return "The provider returned an error.";
}

// Model ke khaane mein halka sa hint
const MODEL_HINT: Record<ProviderId, string> = {
  openai: "e.g. gpt-5.6-luna",
  gemini: "e.g. gemini-3.8-flash",
  hostinger: "e.g. qwen-3.8",
  portkey: "Model name from your Portkey dashboard",
  litellm: "Model name from your LiteLLM config",
};

export default function SettingsTab() {
  const [settings, setSettings] = useState<Settings | null>(null); // form (abhi edit ho raha)
  const [saved, setSaved] = useState<Settings | null>(null); // storage mein jo hai (yahi use hota hai)
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  // Screen khulte hi ek baar: saved settings laao
  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setSaved(s);
    });
  }, []);

  if (!settings || !saved) return <p className="muted">Loading...</p>;

  const active = settings.active;
  const info = PROVIDERS.find((p) => p.id === active)!;
  const config = settings.providers[active];
  const inUse = PROVIDERS.find((p) => p.id === saved.active)!;
  const savedCfg = saved.providers[active];
  const hasSaved = Boolean(savedCfg.apiKey || savedCfg.model || savedCfg.url);

  // Sirf active provider ki config badlo, baaki waise hi rahein
  function updateConfig(patch: Partial<ProviderConfig>) {
    setSettings((s) =>
      s && {
        ...s,
        providers: { ...s.providers, [s.active]: { ...s.providers[s.active], ...patch } },
      },
    );
    setStatus(null);
  }

  function changeProvider(id: ProviderId) {
    setSettings((s) => s && { ...s, active: id });
    setStatus(null);
  }

  // Keys save karo. switchTo = true tabhi jab Test pass ho: tab yahi provider "in use" banega.
  // Save button sirf keys rakhta hai, in-use provider nahi badalta.
  async function save(switchTo = false): Promise<boolean> {
    if (!settings || !saved) return false;

    // LiteLLM: us server ke liye Chrome se permission maango (pehle se hai to popup nahi aayega)
    if (info.needsUrl && config.url) {
      let origin: string;
      try {
        const u = new URL(config.url);
        origin = `${u.protocol}//${u.hostname}/*`;
      } catch {
        setStatus({ kind: "error", text: "Invalid URL, e.g. http://localhost:4000" });
        return false;
      }
      const granted = await chrome.permissions.request({ origins: [origin] });
      if (!granted) {
        setStatus({ kind: "error", text: "Chrome permission was not granted, so LiteLLM calls won't work" });
        return false;
      }
    }

    const next: Settings = { ...settings, active: switchTo ? settings.active : saved.active };
    await saveSettings(next);
    setSaved(next);
    return true;
  }

  async function onSave() {
    if (!(await save())) return;
    setStatus(
      active === saved?.active
        ? { kind: "ok", text: "✅ Saved" }
        : { kind: "ok", text: `✅ ${info.label} keys saved. Press Test to check them and switch to ${info.label}.` },
    );
  }

  // Chune hue provider ki saved key/model/URL mita do. Kaunsa "in use" hai, wo nahi badalta.
  async function onRemove() {
    if (!saved || !settings) return;
    if (!confirm(`Disconnect ${info.label}? Its saved key and model will be deleted from this browser.`)) return;
    const empty = { apiKey: "", model: "", url: "" };
    const oldUrl = saved.providers[active].url;
    const next: Settings = { ...saved, providers: { ...saved.providers, [active]: empty } };
    await saveSettings(next);
    setSaved(next);
    setSettings({ ...settings, providers: { ...settings.providers, [active]: empty } });
    // LiteLLM: us server ki Chrome permission bhi wapas lo
    if (info.needsUrl && oldUrl) {
      try {
        const u = new URL(oldUrl);
        await chrome.permissions.remove({ origins: [`${u.protocol}//${u.hostname}/*`] });
      } catch {
        // URL galat tha to permission thi hi nahi
      }
    }
    setStatus({ kind: "ok", text: `${info.label} disconnected` });
  }

  async function onTest() {
    setBusy(true);
    setStatus({ kind: "info", text: "Testing..." });
    try {
      if (!(await save())) return; // pehle keys save
      const res: BgResponse = await chrome.runtime.sendMessage({ type: "test", provider: active });
      if (!res.ok) {
        // Fail: switch nahi, jo in use tha wahi rahega
        const stillUsing = providerReady(saved!, saved!.active) ? inUse.label : "";
        setStatus({
          kind: "error",
          text:
            `❌ ${info.label} test failed: ${plainError(res.error)} ` +
            (saved!.active === active ? "" : stillUsing ? `Not switched, ${stillUsing} is still in use.` : "Not switched."),
          detail: res.error,
        });
        return;
      }
      await save(true); // pass: ab yahi in use
      setStatus({ kind: "ok", text: `✅ ${info.label} works and is now in use: "${res.text.slice(0, 80)}"` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tab">
      <h2>AI Settings</h2>

      {providerReady(saved, saved.active) ? (
        <p className="in-use">
          ✅ In use: <strong>{inUse.label}</strong> · model <code>{saved.providers[saved.active].model}</code>
        </p>
      ) : (
        <p className="status error">⚠️ No AI provider is set up yet. Fill one in below and press Save.</p>
      )}

      <label>
        Provider
        <select value={active} onChange={(e) => changeProvider(e.target.value as ProviderId)}>
          {PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>


      {info.needsUrl && (
        <label>
          Server URL
          <input
            value={config.url}
            placeholder="e.g. http://localhost:4000"
            onChange={(e) => updateConfig({ url: e.target.value.trim() })}
          />
        </label>
      )}

      <label>
        API key {info.needsUrl && <span className="muted">(optional)</span>}
        {info.keyUrl && (
          <a className="muted" href={info.keyUrl} target="_blank" rel="noreferrer">
            {" "}
            (get a key)
          </a>
        )}
        <div className="row">
          <input
            type={showKey ? "text" : "password"}
            value={config.apiKey}
            autoComplete="off"
            onChange={(e) => updateConfig({ apiKey: e.target.value.trim() })}
          />
          <button type="button" className="ghost" onClick={() => setShowKey((v) => !v)}>
            {showKey ? "Hide" : "Show"}
          </button>
        </div>
      </label>

      <label>
        Model
        <input
          value={config.model}
          placeholder={MODEL_HINT[active]}
          onChange={(e) => updateConfig({ model: e.target.value.trim() })}
        />
      </label>

      <div className="row">
        <button onClick={onSave} disabled={busy}>
          Save
        </button>
        <button onClick={onTest} disabled={busy} className="secondary">
          {busy ? "Testing..." : "Test"}
        </button>
        {hasSaved && (
          <button onClick={onRemove} disabled={busy} className="ghost danger">
            Disconnect
          </button>
        )}
      </div>

      {status && <p className={`status ${status.kind}`}>{status.text}</p>}
      {status?.detail && (
        <details className="sources">
          <summary className="muted">Error details</summary>
          <p className="muted small">{status.detail}</p>
        </details>
      )}

      {active !== saved.active && !status && (
        <p className="muted hint">
          {providerReady(saved, active) ? (
            <>
              To switch to {info.label}, press <strong>Test</strong>.
            </>
          ) : (
            <>
              To use {info.label}, save its API key and model, then press <strong>Test</strong>.
            </>
          )}
        </p>
      )}
    </section>
  );
}
