import type { MessageContent, MessageRecipient, NotificationChannel, SendResult } from "./types";

export class NotificationService {
  constructor(private channels: NotificationChannel[]) {}

  setChannels(channels: NotificationChannel[]) {
    this.channels = channels;
  }

  reachableChannels(recipient: MessageRecipient): NotificationChannel[] {
    return this.channels.filter((c) => c.canReach(recipient));
  }

  async notify(recipient: MessageRecipient, content: MessageContent): Promise<SendResult[]> {
    const targets = this.reachableChannels(recipient);
    if (targets.length === 0) {
      return [{ channel: "email", ok: false, detail: "El paciente no tiene un medio de contacto disponible" }];
    }
    return Promise.all(targets.map((c) => c.send(recipient, content)));
  }

  async notifyVia(name: NotificationChannel["name"], recipient: MessageRecipient, content: MessageContent): Promise<SendResult> {
    const channel = this.channels.find((c) => c.name === name);
    if (!channel) return { channel: name, ok: false, detail: "Canal no disponible" };
    return channel.send(recipient, content);
  }
}
