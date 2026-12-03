import { BaseProvider } from "./base";

// Portkey: URL fixed, key Portkey ke apne header "x-portkey-api-key" mein
export class PortkeyProvider extends BaseProvider {
  protected url() {
    return "https://api.portkey.ai/v1/chat/completions";
  }

  protected headers() {
    return { "x-portkey-api-key": this.config.apiKey };
  }
}
