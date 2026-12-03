// CV ki PDF se saada text nikalna (browser mein hi, free)
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
// "?url": Vite worker file ko dist/ mein copy karke uska address deta hai
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// PDF padhne ka bhaari kaam alag thread (worker) mein hota hai, taaki side panel na atke
GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

export async function pdfToText(file: File): Promise<string> {
  if (file.type !== "application/pdf") throw new Error("Sirf PDF file chuno");
  if (file.size > MAX_SIZE) throw new Error("File 5 MB se badi hai");

  const pdf = await getDocument({ data: await file.arrayBuffer() }).promise;

  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    for (const item of content.items) {
      // hasEOL = line yahan khatam hoti hai
      if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
    }
    text += "\n";
  }

  if (text.trim().length < 100) {
    throw new Error(
      "Is PDF mein text nahi mila, ye shayad scan ki hui photo hai. Word/Google Docs se 'Save as PDF' karke do.",
    );
  }

  // Faltu spaces aur khaali lines saaf karo
  return text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
