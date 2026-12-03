import { BaseProvider } from "./base";

// Hostinger AI Router: URL fixed, key "Authorization: Bearer" mein
export class HostingerProvider extends BaseProvider {
  protected url() {
    return "https://router.hostinger.com/v1/chat/completions";
  }

  protected headers() {
    return { Authorization: `Bearer ${this.config.apiKey}` };
  }
}
