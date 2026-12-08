import { EmailChannel } from "./EmailChannel";
import { LoggedChannel, SupabaseMessageLog } from "./LoggedChannel";
import { NotificationService } from "./NotificationService";
import { MetaCloudAdapter } from "./providers/MetaCloudAdapter";
import { TwilioAdapter } from "./providers/TwilioAdapter";
import type { WhatsAppProvider } from "./providers/WhatsAppProvider";
import { WhatsAppChannel } from "./WhatsAppChannel";

export class ChannelFactory {
  static whatsAppProvider(env: NodeJS.ProcessEnv = process.env): WhatsAppProvider | null {
    switch ((env.WHATSAPP_PROVIDER || "").toLowerCase()) {
      case "meta":
        return MetaCloudAdapter.fromEnv(env);
      case "twilio":
        return TwilioAdapter.fromEnv(env);
      default:
        return null;
    }
  }

  static whatsAppEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
    return ChannelFactory.whatsAppProvider(env) !== null;
  }

  static createService(db?: any, env: NodeJS.ProcessEnv = process.env): NotificationService {
    const channels = [new EmailChannel(env.RESEND_API_KEY), new WhatsAppChannel(ChannelFactory.whatsAppProvider(env))];
    if (!db) return new NotificationService(channels);
    const log = new SupabaseMessageLog(db);
    return new NotificationService(channels.map((c) => new LoggedChannel(c, log)));
  }
}
