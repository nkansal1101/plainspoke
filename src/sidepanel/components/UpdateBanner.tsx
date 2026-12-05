// Panel ke upar patti: naya version aaya ho to. ✕ dabane par us version ke liye nahi dikhegi.
import { useEffect, useState } from "react";
import { DOWNLOAD_URL, checkForUpdate, currentVersion, isNewer } from "../lib/updates";
import type { UpdateInfo } from "../lib/updates";

export default function UpdateBanner() {
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    chrome.storage.local.get("updateDismissed").then((r) => setDismissed((r.updateDismissed as string) ?? null));
    checkForUpdate().then(setInfo);
  }, []);

  if (!info || !isNewer(info.latest, currentVersion()) || dismissed === info.latest) return null;

  function dismiss() {
    if (!info) return;
    setDismissed(info.latest);
    chrome.storage.local.set({ updateDismissed: info.latest });
  }

  return (
    <div className="update-banner">
      <span>
        🆕 <strong>Plainspoke v{info.latest}</strong> is available (you have v{currentVersion()}).
      </span>
      <span className="row">
        <a className="button" href={DOWNLOAD_URL} target="_blank" rel="noreferrer">
          Download
        </a>
        {info.url && (
          <a className="muted" href={info.url} target="_blank" rel="noreferrer">
            What's new
          </a>
        )}
        <button className="icon" title="Dismiss" aria-label="Dismiss" onClick={dismiss}>
          ✕
        </button>
      </span>
      <span className="muted small">
        Unzip it, replace the files in your plainspoke folder, then click ↻ on chrome://extensions. Your data stays.
      </span>
    </div>
  );
}
