// Meri Info tab: CV upload -> preview -> Story Bank, edit, Export/Import
import { useEffect, useRef, useState } from "react";
import { emptyStoryBank, getStoryBank, saveStoryBank } from "../../shared/storage";
import { SECTIONS } from "../../shared/types";
import type { StoryBank, StoryItem } from "../../shared/types";
import { extractFromCv, mergeCv } from "../lib/cvToStoryBank";
import { pdfToText } from "../lib/pdf";
import StoryBankEditor from "./StoryBankEditor";

type Status = { kind: "ok" | "error" | "info"; text: string } | null;

// Nayi CV ka preview: save tabhi hoga jab "Lagao" dabaoge
interface Preview {
  merged: StoryBank;
  added: number;
  removed: number;
  kept: number;
}

// Kisi Story Bank mein kis source ki kitni lines hain
function count(bank: StoryBank, ...sources: StoryItem["source"][]): number {
  return SECTIONS.reduce(
    (n, s) => n + bank.sections[s.id].filter((i) => sources.includes(i.source)).length,
    0,
  );
}

function shortDate(iso: string): string {
  return iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
}

export default function MeriInfoTab() {
  const [bank, setBank] = useState<StoryBank | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const cvInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getStoryBank().then(setBank);
  }, []);

  if (!bank) return <p className="muted">Loading...</p>;

  // ---- CV upload ----
  async function onCvChosen(file: File | undefined) {
    if (!file || !bank) return;
    setBusy(true);
    setPreview(null);
    try {
      setStatus({ kind: "info", text: "Reading the PDF..." });
      const cvText = await pdfToText(file);

      setStatus({ kind: "info", text: "Extracting facts with AI... (10-30 sec)" });
      const extracted = await extractFromCv(cvText);

      const merged = mergeCv(bank, extracted, file.name, cvText);
      setPreview({
        merged,
        added: count(merged, "cv"),
        removed: count(bank, "cv"),
        kept: count(bank, "manual", "interview"),
      });
      setStatus(null);
    } catch (e) {
      setStatus({ kind: "error", text: `❌ ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setBusy(false);
    }
  }

  async function applyPreview() {
    if (!preview) return;
    setBank(await saveStoryBank(preview.merged));
    setPreview(null);
    setStatus({ kind: "ok", text: "✅ Story Bank updated" });
  }

  // ---- Editor ka har badlav turant save ----
  async function onEdit(next: StoryBank) {
    setBank(next);
    setBank(await saveStoryBank(next));
  }

  // ---- Export ----
  function onExport() {
    if (!bank) return;
    const blob = new Blob([JSON.stringify(bank, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `story-bank-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---- Import ----
  async function onImport(file: File | undefined) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== "object" || typeof data.sections !== "object") {
        throw new Error("This doesn't look like a Story Bank file");
      }
      if (!confirm("This will replace your current Story Bank. Continue?")) return;

      // Sirf sahi dikhne wali lines lo
      const clean = emptyStoryBank();
      for (const s of SECTIONS) {
        const items: unknown[] = Array.isArray(data.sections[s.id]) ? data.sections[s.id] : [];
        clean.sections[s.id] = items
          .filter((i: any) => i && typeof i.text === "string" && i.text.trim())
          .map((i: any) => ({
            id: typeof i.id === "string" ? i.id : crypto.randomUUID(),
            text: i.text.trim(),
            source: ["cv", "interview", "manual"].includes(i.source) ? i.source : "manual",
          }));
      }
      clean.cvName = typeof data.cvName === "string" ? data.cvName : "";
      clean.cvText = typeof data.cvText === "string" ? data.cvText : "";

      setBank(await saveStoryBank(clean));
      setStatus({ kind: "ok", text: "✅ Imported" });
    } catch (e) {
      setStatus({ kind: "error", text: `❌ Import failed: ${e instanceof Error ? e.message : String(e)}` });
    }
  }

  return (
    <section className="tab">
      {/* 1. CV box */}
      <div className="row cv-box">
        <span className="cv-name">
          {bank.cvName ? (
            <>
              CV: {bank.cvName} <span className="muted">· {shortDate(bank.updatedAt)}</span>
            </>
          ) : (
            <span className="muted">No CV yet</span>
          )}
        </span>
        <button onClick={() => cvInput.current?.click()} disabled={busy}>
          {bank.cvName ? "Replace CV" : "Upload CV (PDF)"}
        </button>
        <input
          ref={cvInput}
          type="file"
          accept="application/pdf"
          hidden
          onChange={(e) => {
            onCvChosen(e.target.files?.[0]);
            e.target.value = ""; // same file dobara chun sako
          }}
        />
      </div>

      {status && <p className={`status ${status.kind}`}>{status.text}</p>}

      {/* 2. Preview */}
      {preview && (
        <div className="preview">
          <strong>From the new CV:</strong>
          <ul>
            <li>➕ {preview.added} new lines</li>
            {preview.removed > 0 && <li>➖ {preview.removed} old CV lines will be removed</li>}
            {preview.kept > 0 && <li>✔ {preview.kept} of your own lines stay as they are</li>}
          </ul>
          <div className="row">
            <button onClick={applyPreview}>Apply</button>
            <button className="secondary" onClick={() => setPreview(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* 3. Story Bank */}
      <h2>Story Bank</h2>
      <StoryBankEditor bank={bank} onChange={onEdit} />

      {/* 4. Export / Import */}
      <div className="row">
        <button className="secondary" onClick={onExport}>
          Export
        </button>
        <button className="secondary" onClick={() => importInput.current?.click()}>
          Import
        </button>
        <input
          ref={importInput}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => {
            onImport(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </section>
  );
}
