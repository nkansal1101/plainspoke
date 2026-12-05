import { BaseProvider } from "./base";

// LiteLLM: tumhara apna server. URL settings se aata hai, key optional hai.
export class LiteLLMProvider extends BaseProvider {
  protected url() {
    // Aakhri "/" hatao, phir /chat/completions jodo
    return this.config.url.replace(/\/+$/, "") + "/chat/completions";
  }

  protected headers(): Record<string, string> {
    return this.config.apiKey ? { Authorization: `Bearer ${this.config.apiKey}` } : {};
  }

  // Base class key zaroori maanti hai; LiteLLM mein key ki jagah URL zaroori hai
  validate() {
    if (!this.config.url) return "Enter your LiteLLM server URL";
    if (!this.config.model) return "Enter a LiteLLM model name";
    return null;
  }
}
