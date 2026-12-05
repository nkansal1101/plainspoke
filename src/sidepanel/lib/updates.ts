// Naya version aaya? Din mein zyada se zyada ek baar GitHub se latest release poochte hain.
// Sirf ek GET request; user ka koi data nahi jaata. Jawab chrome.storage.local mein yaad rehta hai.
const REPO = "nkansal1101/plainspoke";
export const DOWNLOAD_URL = `https://github.com/${REPO}/releases/latest/download/plainspoke.zip`;
const DAY = 24 * 60 * 60 * 1000;

export interface UpdateInfo {
  latest: string; // jaise "1.0.1"
  url: string; // release page (What's new)
  checkedAt: number;
}

export const currentVersion = () => chrome.runtime.getManifest().version;

// "1.0.10" > "1.0.9" (number ke hisaab se, text ke nahi)
export function isNewer(latest: string, current: string): boolean {
  const a = latest.split(".").map(Number);
  const b = current.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  const { updateInfo } = await chrome.storage.local.get("updateInfo");
  const saved = updateInfo as UpdateInfo | undefined;
  if (saved && Date.now() - saved.checkedAt < DAY) return saved;

  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return saved ?? null;
    const data = await res.json();
    const latest = String(data?.tag_name ?? "").replace(/^v/, "");
    if (!/^\d+(\.\d+)*$/.test(latest)) return saved ?? null;
    const info: UpdateInfo = { latest, url: String(data?.html_url ?? ""), checkedAt: Date.now() };
    await chrome.storage.local.set({ updateInfo: info });
    return info;
  } catch {
    return saved ?? null; // internet nahi / GitHub down: chupchaap
  }
}
