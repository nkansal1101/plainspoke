// Offscreen page: EmbeddingGemma model yahan chalta hai.
// Text do -> har text ke 384 numbers ("fingerprint") wapas.
// Model ek baar load hota hai aur jab tak ye page khula hai, memory mein rehta hai.
import { AutoModel, AutoTokenizer, env } from "@huggingface/transformers";
import type { EmbedKind, EmbedResponse, ModelStatus, OffscreenRequest } from "../shared/types";

const MODEL_ID = "onnx-community/embeddinggemma-300m-ONNX";
const DIMS = 384; // model 768 deta hai; pehle 384 rakh kar bhi quality lagbhag same (Matryoshka)
const BATCH = 16; // ek baar mein itne texts, taaki memory na bhare

// EmbeddingGemma ke labels: inke bina matching kamzor hoti hai
const PREFIX: Record<EmbedKind, string> = {
  query: "task: search result | query: ",
  passage: "title: none | text: ",
};

// Engine (ONNX Runtime) ki files extension ke andar se lo, internet se nahi
const onnxWasm = env.backends.onnx.wasm!;
onnxWasm.wasmPaths = {
  mjs: chrome.runtime.getURL("ort/ort-wasm-simd-threaded.asyncify.mjs"),
  wasm: chrome.runtime.getURL("ort/ort-wasm-simd-threaded.asyncify.wasm"),
};
env.allowLocalModels = false; // model sirf Hugging Face se (pehli baar), phir browser cache se

// Pehle galti se normal q4 file (~197 MB) download hui thi jo chalti nahi; cache se hata do
const OLD_FILES = ["onnx/model_q4.onnx", "onnx/model_q4.onnx_data"].map(
  (f) => `https://huggingface.co/${MODEL_ID}/resolve/main/${f}`,
);
caches
  .open("transformers-cache")
  .then((c) => Promise.all(OLD_FILES.map((url) => c.delete(url))))
  .catch(() => {});

function sendStatus(status: ModelStatus) {
  // Koi sun na raha ho (side panel band) to error aata hai; use chhod do
  chrome.runtime.sendMessage(status).catch(() => {});
}

type Loaded = {
  tokenizer: Awaited<ReturnType<typeof AutoTokenizer.from_pretrained>>;
  model: Awaited<ReturnType<typeof AutoModel.from_pretrained>>;
};
let loading: Promise<Loaded> | null = null;

// Model pehli baar maangne par load; doosri baar wahi promise
function loadModel(): Promise<Loaded> {
  if (!loading) {
    let lastPercent = -1;
    loading = (async () => {
      sendStatus({ type: "model-status", state: "loading", percent: 0 });
      const [tokenizer, model] = await Promise.all([
        AutoTokenizer.from_pretrained(MODEL_ID),
        AutoModel.from_pretrained(MODEL_ID, {
          // "no_gather" wala q4: normal q4 ka ek hissa (GatherBlockQuantized) browser engine (wasm) mein nahi chalta
          model_file_name: "model_no_gather",
          dtype: "q4",
          device: "wasm",
          progress_callback: (p) => {
            if (p.status !== "progress_total") return;
            const percent = Math.floor(p.progress);
            if (percent === lastPercent) return; // har % par ek hi message
            lastPercent = percent;
            sendStatus({ type: "model-status", state: "loading", percent });
          },
        }),
      ]);
      sendStatus({ type: "model-status", state: "ready" });
      return { tokenizer, model };
    })().catch((e) => {
      loading = null; // agli baar dobara try ho sake
      sendStatus({ type: "model-status", state: "error", error: String(e?.message ?? e) });
      throw e;
    });
  }
  return loading;
}

// 768 mein se pehle 384 numbers, phir length 1 karo (taaki matching mein seedha dot product chale)
function shorten(full: Float32Array | number[]): number[] {
  const v = Array.from(full.slice(0, DIMS));
  const len = Math.hypot(...v) || 1;
  return v.map((x) => x / len);
}

async function embed(kind: EmbedKind, texts: string[]): Promise<number[][]> {
  const { tokenizer, model } = await loadModel();
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH).map((t) => PREFIX[kind] + t);
    const inputs = tokenizer(batch, { padding: true, truncation: true, max_length: 512 });
    const { sentence_embedding } = await model(inputs);
    const data = sentence_embedding.data as Float32Array;
    const width = sentence_embedding.dims[1]; // 768
    for (let r = 0; r < batch.length; r++) out.push(shorten(data.subarray(r * width, (r + 1) * width)));
  }
  return out;
}

chrome.runtime.onMessage.addListener((msg: OffscreenRequest, _sender, sendResponse) => {
  if (msg?.target !== "offscreen") return false; // ye message hamare liye nahi
  if (msg.type === "embed") {
    embed(msg.kind, msg.texts)
      .then((vectors): EmbedResponse => ({ ok: true, vectors }))
      .catch((e): EmbedResponse => ({ ok: false, error: String(e?.message ?? e) }))
      .then(sendResponse);
    return true; // jawab baad mein (async) aayega
  }
  return false;
});
