// AI ke jawab se JSON nikalna. Model kabhi ```json ``` mein lapet deta hai,
// JSON se pehle/baad kuch likh deta hai, ya string ke andar asli "Enter" (newline) daal deta hai.
// Teeno sambhal lete hain.

// String ke andar ke asli newline/tab ko \n / \t mein badlo (JSON mein raw newline allowed nahi)
function escapeRawNewlines(s: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  for (const ch of s) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      else if (ch === "\n") { out += "\\n"; continue; }
      else if (ch === "\r") continue;
      else if (ch === "\t") { out += "\\t"; continue; }
    } else if (ch === '"') {
      inString = true;
    }
    out += ch;
  }
  return out;
}

export function parseJsonReply(raw: string): any {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  const candidates = [cleaned, match?.[0], match && escapeRawNewlines(match[0])].filter(Boolean) as string[];

  for (const c of candidates) {
    try {
      return JSON.parse(c);
    } catch {
      // agla try
    }
  }

  // Test ke liye: shuru aur aakhir dono dikhao (aakhir se pata chalta hai jawab kata to nahi)
  const tail = cleaned.slice(-150);
  const cut = !cleaned.endsWith("}") ? " (jawab beech mein kata hua lagta hai)" : "";
  throw new Error(
    `AI ka jawab JSON nahi tha${cut}. Shuru: "${cleaned.slice(0, 120)}" ... Aakhir: "${tail}"`,
  );
}
