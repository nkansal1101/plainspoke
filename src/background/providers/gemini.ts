import { BaseProvider } from "./base";

// Google Gemini: Gemini API ka OpenAI-jaisa raasta, to jawab ka format baaki providers jaisa hi.
// Key aistudio.google.com se, "Authorization: Bearer" mein.
export class GeminiProvider extends BaseProvider {
  protected url() {
    return "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
  }

  protected headers() {
    return { Authorization: `Bearer ${this.config.apiKey}` };
  }
}
