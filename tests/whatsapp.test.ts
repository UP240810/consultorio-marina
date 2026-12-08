import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "crypto";
import { MetaCloudAdapter } from "../src/lib/notifications/providers/MetaCloudAdapter";
import { TwilioAdapter } from "../src/lib/notifications/providers/TwilioAdapter";
import { WhatsAppChannel } from "../src/lib/notifications/WhatsAppChannel";
import { LoggedChannel, type MessageLogEntry } from "../src/lib/notifications/LoggedChannel";
import { AppointmentMessageBuilder } from "../src/lib/notifications/AppointmentMessageBuilder";
import { ChannelFactory } from "../src/lib/notifications/ChannelFactory";
import { parseReply, commandFor } from "../src/lib/notifications/ReplyCommands";
import {
  parseMetaWebhook,
  parseTwilioWebhook,
  twiml,
  verifyMetaSignature,
  verifyTwilioSignature,
} from "../src/lib/notifications/webhooks";
import { appointment, patient } from "./helpers";

function fakeFetch(response: unknown, status = 200) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fn = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(response), { status });
  };
  return { fn, calls };
}

const appt = appointment({ scheduled_at: "2026-12-10T16:00:00.000Z" });
const builder = () => new AppointmentMessageBuilder("https://consultorio.test").forPatient(patient()).aboutAppointment(appt);

test("Builder: recordatorio con enlace, hora local y parámetros de plantilla", () => {
  const msg = builder().asReminder().build();
  assert.match(msg.text, /jueves, 10 de diciembre/);
  assert.match(msg.text, /10:00/);
  assert.match(msg.text, new RegExp(`https://consultorio.test/confirmar/${appt.confirm_token}`));
  assert.match(msg.text, /SI para confirmar o NO para cancelar/);
  assert.equal(msg.template?.key, "recordatorio");
  assert.equal(msg.template?.params.length, 4);
  assert.equal(msg.template?.params[0], "Ana");
  assert.equal(msg.appointmentId, appt.id);
  assert.ok(!msg.html.includes("<script"));
});

test("Builder: escapa el nombre del paciente en HTML", () => {
  const msg = new AppointmentMessageBuilder("https://x")
    .forPatient(patient({ full_name: "<img src=x> Pérez" }))
    .aboutAppointment(appt)
    .asReminder()
    .build();
  assert.ok(msg.html.includes("&lt;img"));
});

test("Adapter Meta: envía plantilla con parámetros y respeta el idioma", async () => {
  const http = fakeFetch({ messages: [{ id: "wamid.1" }] });
  const adapter = new MetaCloudAdapter(
    { token: "T", phoneNumberId: "123", language: "es_MX", templates: { recordatorio: "recordatorio_cita" } },
    http.fn
  );
  const msg = builder().asReminder().build();
  const res = await adapter.sendTemplate("524491234567", msg.template!, msg.text);
  assert.deepEqual(res, { ok: true, id: "wamid.1" });
  assert.equal(http.calls[0].url, "https://graph.facebook.com/v21.0/123/messages");
  const body = JSON.parse(String(http.calls[0].init?.body));
  assert.equal(body.type, "template");
  assert.equal(body.template.name, "recordatorio_cita");
  assert.equal(body.template.language.code, "es_MX");
  assert.equal(body.template.components[0].parameters[3].text, `https://consultorio.test/confirmar/${appt.confirm_token}`);
  assert.equal((http.calls[0].init?.headers as Record<string, string>).Authorization, "Bearer T");
});

test("Adapter Meta: sin plantilla configurada manda texto; reporta errores de la API", async () => {
  const http = fakeFetch({ error: { message: "(#131030) Recipient not in allowed list" } }, 400);
  const adapter = new MetaCloudAdapter({ token: "T", phoneNumberId: "123", templates: {} }, http.fn);
  const res = await adapter.sendTemplate("524491234567", { key: "recordatorio", params: [] }, "hola");
  assert.equal(JSON.parse(String(http.calls[0].init?.body)).type, "text");
  assert.equal(res.ok, false);
  assert.match(res.error!, /131030/);
});

test("Adapter Meta: botones de respuesta rápida con el token", async () => {
  const http = fakeFetch({ messages: [{ id: "x" }] });
  const adapter = new MetaCloudAdapter({ token: "T", phoneNumberId: "1", templates: { recordatorio: "r" } }, http.fn);
  await adapter.sendTemplate("52", { key: "recordatorio", params: ["a"], quickReplies: ["CONFIRMAR:abc", "CANCELAR:abc"] }, "t");
  const comps = JSON.parse(String(http.calls[0].init?.body)).template.components;
  assert.equal(comps[1].sub_type, "quick_reply");
  assert.equal(comps[2].parameters[0].payload, "CANCELAR:abc");
});

test("Adapter Twilio: formulario con ContentSid y variables numeradas", async () => {
  const http = fakeFetch({ sid: "SM1" }, 201);
  const adapter = new TwilioAdapter(
    { accountSid: "AC1", authToken: "tok", from: "+14155238886", contentSids: { recordatorio: "HX1" } },
    http.fn
  );
  const msg = builder().asReminder().build();
  const res = await adapter.sendTemplate("524491234567", msg.template!, msg.text);
  assert.deepEqual(res, { ok: true, id: "SM1" });
  const form = new URLSearchParams(String(http.calls[0].init?.body));
  assert.equal(form.get("To"), "whatsapp:+524491234567");
  assert.equal(form.get("From"), "whatsapp:+14155238886");
  assert.equal(form.get("ContentSid"), "HX1");
  assert.equal(JSON.parse(form.get("ContentVariables")!)["1"], "Ana");
  assert.match(String((http.calls[0].init?.headers as Record<string, string>).Authorization), /^Basic /);
});

test("Canal WhatsApp: respeta la autorización del paciente y valida el teléfono", async () => {
  const http = fakeFetch({ messages: [{ id: "1" }] });
  const channel = new WhatsAppChannel(new MetaCloudAdapter({ token: "T", phoneNumberId: "1", templates: {} }, http.fn));
  const msg = builder().asReminder().build();
  assert.equal(channel.canReach({ name: "A", phone: "449 123 4567", whatsappOptIn: false }), false);
  assert.equal(channel.canReach({ name: "A", phone: "12", whatsappOptIn: true }), false);
  assert.equal((await channel.send({ name: "A", phone: "449 123 4567", whatsappOptIn: false }, msg)).ok, false);
  assert.equal((await channel.send({ name: "A", phone: "449 123 4567" }, msg)).ok, true);
  assert.equal(http.calls.length, 1);
  assert.equal(new WhatsAppChannel(null).canReach({ name: "A", phone: "449 123 4567" }), false);
});

test("Decorator: registra cada envío en la bitácora sin alterar el resultado", async () => {
  const entries: MessageLogEntry[] = [];
  const inner = new WhatsAppChannel(new MetaCloudAdapter({ token: "T", phoneNumberId: "1", templates: {} }, fakeFetch({}, 500).fn));
  const logged = new LoggedChannel(inner, { record: async (e) => void entries.push(e) });
  const res = await logged.send({ name: "A", phone: "4491234567" }, builder().asReminder().build());
  assert.equal(res.ok, false);
  assert.deepEqual(entries.map((e) => [e.channel, e.status]), [["whatsapp", "fallido"]]);
});

test("Factory: elige el proveedor según WHATSAPP_PROVIDER", () => {
  assert.equal(ChannelFactory.whatsAppProvider({} as any), null);
  assert.equal(ChannelFactory.whatsAppProvider({ WHATSAPP_PROVIDER: "meta" } as any), null);
  assert.equal(
    ChannelFactory.whatsAppProvider({ WHATSAPP_PROVIDER: "meta", WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "1" } as any)?.id,
    "meta"
  );
  assert.equal(
    ChannelFactory.whatsAppProvider({
      WHATSAPP_PROVIDER: "twilio",
      TWILIO_ACCOUNT_SID: "AC",
      TWILIO_AUTH_TOKEN: "t",
      TWILIO_WHATSAPP_FROM: "+1",
    } as any)?.id,
    "twilio"
  );
});

test("Respuestas del paciente: SI, NO, botones y texto libre", () => {
  for (const t of ["SI", "sí", "Si, ahí estaré", "1", "confirmo", "OK"]) assert.equal(parseReply({ text: t }).intent, "confirmar", t);
  for (const t of ["NO", "no puedo", "2", "Cancelar", "no podré ir"]) assert.equal(parseReply({ text: t }).intent, "cancelar", t);
  for (const t of ["hola", "", "¿a qué hora es?", "sin dinero"]) assert.equal(parseReply({ text: t }).intent, "desconocido", t);
  const token = "00000000-0000-4000-8000-000000000123";
  assert.deepEqual(parseReply({ payload: `CANCELAR:${token}` }), { intent: "cancelar", token });
  assert.equal(commandFor("confirmar").intent, "confirmar");
});

test("Webhook Meta: extrae texto, botón de plantilla y botón interactivo", () => {
  const body = {
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                { id: "1", from: "5214491234567", type: "text", text: { body: "SI" } },
                { id: "2", from: "5214491234567", type: "button", button: { payload: "CONFIRMAR:x", text: "Confirmar" } },
                { id: "3", from: "5214491234567", type: "interactive", interactive: { button_reply: { id: "CANCELAR:y", title: "Cancelar" } } },
              ],
              statuses: [{ id: "s" }],
            },
          },
        ],
      },
    ],
  };
  const parsed = parseMetaWebhook(body);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].text, "SI");
  assert.equal(parsed[1].payload, "CONFIRMAR:x");
  assert.equal(parsed[2].payload, "CANCELAR:y");
  assert.deepEqual(parseMetaWebhook({ entry: [{ changes: [{ value: { statuses: [{}] } }] }] }), []);
});

test("Webhook Meta: verifica la firma X-Hub-Signature-256", () => {
  const raw = JSON.stringify({ a: 1 });
  const good = "sha256=" + createHmac("sha256", "secreto").update(raw).digest("hex");
  assert.ok(verifyMetaSignature(raw, good, "secreto"));
  assert.ok(!verifyMetaSignature(raw, good, "otro"));
  assert.ok(!verifyMetaSignature(raw + " ", good, "secreto"));
  assert.ok(!verifyMetaSignature(raw, null, "secreto"));
});

test("Webhook Twilio: firma, parámetros y TwiML", () => {
  const url = "https://consultorio.test/api/whatsapp/twilio";
  const params = { Body: "NO", From: "whatsapp:+5214491234567", MessageSid: "SM1" };
  const data = url + "Body" + "NO" + "From" + "whatsapp:+5214491234567" + "MessageSid" + "SM1";
  const signature = createHmac("sha1", "tok").update(data).digest("base64");
  assert.ok(verifyTwilioSignature(url, params, signature, "tok"));
  assert.ok(!verifyTwilioSignature(url, { ...params, Body: "SI" }, signature, "tok"));
  assert.deepEqual(parseTwilioWebhook(params), { id: "SM1", from: "5214491234567", text: "NO", payload: null });
  assert.equal(twiml("a < b & c"), '<?xml version="1.0" encoding="UTF-8"?><Response><Message>a &lt; b &amp; c</Message></Response>');
});
