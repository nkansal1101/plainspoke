import { BaseProvider } from "./base";

// OpenAI: URL fixed, key "Authorization: Bearer" mein
export class OpenAIProvider extends BaseProvider {
  protected url() {
    return "https://api.openai.com/v1/chat/completions";
  }

  protected headers() {
    return { Authorization: `Bearer ${this.config.apiKey}` };
  }
}
