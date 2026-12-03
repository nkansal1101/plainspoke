// AI ke jawab se JSON nikalna. Model kabhi ```json ``` mein lapet deta hai,
// ya JSON se pehle/baad kuch likh deta hai; dono theek se sambhal lete hain.
export function parseJsonReply(raw: string): any {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        // neeche wala error
      }
    }
    // Test ke liye: model ne asal mein kya bheja, wo bhi dikhao
    throw new Error(`AI ka jawab JSON nahi tha. Model ne bheja: "${cleaned.slice(0, 200)}"`);
  }
}
