import { test } from "node:test";
import assert from "node:assert/strict";
import { AppointmentService, AgendaError } from "../src/lib/appointments/AppointmentService";
import { AppointmentMessageBuilder } from "../src/lib/notifications/AppointmentMessageBuilder";
import { zonedToUtcISO } from "../src/lib/utils/timezone";
import { MemoryAppointments, MemoryBlocks, MemoryPatients, appointment, fakeDb, patient, spyNotifications } from "./helpers";

const NOW = new Date("2026-12-08T15:00:00.000Z");

function setup(items = [] as ReturnType<typeof appointment>[], blocks = new MemoryBlocks()) {
  const appointments = new MemoryAppointments(items);
  const patients = new MemoryPatients([patient(), patient({ id: "p2", full_name: "Diego Hernández", phone: "449 234 5678" })]);
  const spies = spyNotifications();
  const { db, calls, counts } = fakeDb();
  const service = new AppointmentService(db, {
    appointments,
    patients,
    blocks,
    notifications: spies.service,
    builder: () => new AppointmentMessageBuilder("https://consultorio.test"),
    now: () => NOW,
  });
  return { service, appointments, spies, calls, counts };
}

test("agenda una cita en hora de CDMX", async () => {
  const { service, appointments } = setup();
  const result = await service.schedule({ patientId: "p1", date: "2026-12-09", time: "09:40", price: 700 });
  assert.equal(result.created.length, 1);
  assert.equal(appointments.items[0].scheduled_at, "2026-12-09T15:40:00.000Z");
});

test("rechaza empalmes, pasado, fuera de horario y pacientes dados de alta", async () => {
  const { service } = setup([appointment({ scheduled_at: zonedToUtcISO("2026-12-09", "09:40") })]);
  await assert.rejects(service.schedule({ patientId: "p1", date: "2026-12-09", time: "10:00" }), (e: AgendaError) => e.status === 409);
  await assert.rejects(service.schedule({ patientId: "p1", date: "2026-12-07", time: "10:00" }), /pasado/);
  await assert.rejects(service.schedule({ patientId: "p1", date: "2026-12-09", time: "20:00" }), /horario de atención/);
  const { service: s2 } = setup();
  (s2 as any).patients.items[0].status = "de_alta";
  await assert.rejects(s2.schedule({ patientId: "p1", date: "2026-12-09", time: "10:00" }), /dado de alta/);
});

test("citas recurrentes omiten semanas ocupadas o bloqueadas", async () => {
  const busy = appointment({ patient_id: "p2", scheduled_at: zonedToUtcISO("2026-12-16", "10:30") });
  const blocks = new MemoryBlocks([
    { id: "b", doctor_id: "d1", created_at: "", reason: "Vacaciones", starts_at: zonedToUtcISO("2026-12-23", "00:00"), ends_at: zonedToUtcISO("2026-12-23", "23:59") },
  ]);
  const { service } = setup([busy], blocks);
  const result = await service.schedule({ patientId: "p1", date: "2026-12-09", time: "10:30", repeatWeeks: 4 });
  assert.equal(result.created.length, 2);
  assert.deepEqual(result.skipped.map((s) => s.date), ["2026-12-16", "2026-12-23"]);
  assert.match(result.skipped[1].reason, /Vacaciones/);
});

test("reagendar reinicia confirmación y recordatorio", async () => {
  const a = appointment({ status: "confirmada", confirmed_at: "x", reminder_sent_at: "y" });
  const { service } = setup([a]);
  const updated = await service.reschedule(a.id, "2026-12-11", "12:10");
  assert.equal(updated.status, "agendada");
  assert.equal(updated.confirmed_at, null);
  assert.equal(updated.reminder_sent_at, null);
  assert.equal(updated.scheduled_at, "2026-12-11T18:10:00.000Z");
});

test("finalizar: solo si ya empezó; registra ingreso y envía encuesta", async () => {
  const future = appointment();
  const started = appointment({ scheduled_at: "2026-12-08T14:30:00.000Z" });
  const { service, spies, calls } = setup([future, started]);
  await assert.rejects(service.complete(future.id), /todavía no empieza/);
  const { appointment: done } = await service.complete(started.id);
  assert.equal(done.status, "completada");
  const income = calls.find((c) => c.table === "finance_entries");
  assert.equal((income?.payload as any).amount, 700);
  assert.equal(spies.email.sent[0].content.template?.key, "encuesta");
  assert.equal(spies.whatsapp.sent.length, 1);
  await assert.rejects(service.complete(started.id), (e: AgendaError) => e.status === 409);
});

test("no permite confirmar una cita cancelada desde el enlace", async () => {
  const a = appointment({ status: "cancelada" });
  const { service } = setup([a]);
  await assert.rejects(service.confirmByToken(a.confirm_token), (e: AgendaError) => e.status === 409);
});

test("WhatsApp: el paciente responde SI y la cita se confirma", async () => {
  const a = appointment();
  const { service, appointments, calls } = setup([a]);
  const out = await service.handleWhatsAppReply({ from: "5214491234567", text: "Sí" });
  assert.equal(out.outcome, "confirmada");
  assert.equal(appointments.items[0].status, "confirmada");
  assert.ok(appointments.items[0].confirmed_at);
  assert.match(out.reply!.content.text, /quedó confirmada/);
  assert.ok(calls.some((c) => c.table === "reminder_logs" && (c.payload as any).status === "recibido"));
});

test("WhatsApp: el paciente responde NO y la cita se cancela", async () => {
  const a = appointment();
  const { service, appointments } = setup([a]);
  const out = await service.handleWhatsAppReply({ from: "524491234567", text: "no puedo" });
  assert.equal(out.outcome, "cancelada");
  assert.equal(appointments.items[0].status, "cancelada");
  assert.match(out.reply!.content.text, /Cancelamos tu cita/);
});

test("WhatsApp: botón con token confirma la cita exacta aunque haya otra antes", async () => {
  const first = appointment({ scheduled_at: "2026-12-09T15:00:00.000Z" });
  const second = appointment({ scheduled_at: "2026-12-12T15:00:00.000Z" });
  const { service } = setup([first, second]);
  const out = await service.handleWhatsAppReply({ from: "x", payload: `CONFIRMAR:${second.confirm_token}` });
  assert.equal(out.appointment?.id, second.id);
  assert.equal(second.status, "confirmada");
  assert.equal(first.status, "agendada");
});

test("WhatsApp: texto no reconocido responde con instrucciones; número sin citas recibe aviso", async () => {
  const a = appointment();
  const { service } = setup([a]);
  const help = await service.handleWhatsAppReply({ from: "4491234567", text: "¿dónde es el consultorio?" });
  assert.equal(help.outcome, "sin_cambios");
  assert.match(help.reply!.content.text, /responde SI para confirmar o NO para cancelar/);
  assert.equal(a.status, "agendada");
  const none = await service.handleWhatsAppReply({ from: "5219999999999", text: "SI" });
  assert.equal(none.outcome, "sin_cita");
  assert.ok(none.fallbackText);
});

test("WhatsApp: confirmar dos veces no falla", async () => {
  const a = appointment({ status: "confirmada" });
  const { service } = setup([a]);
  const out = await service.handleWhatsAppReply({ from: "4491234567", text: "SI" });
  assert.equal(out.outcome, "confirmada");
});

test("recordatorios pendientes: envía por correo y WhatsApp y marca la cita", async () => {
  const tomorrow = appointment({ scheduled_at: zonedToUtcISO("2026-12-09", "10:30") });
  const later = appointment({ scheduled_at: zonedToUtcISO("2026-12-15", "10:30") });
  const { service, spies } = setup([tomorrow, later]);
  const report = await service.sendPendingReminders(1);
  assert.equal(report.length, 1);
  assert.ok(tomorrow.reminder_sent_at);
  assert.equal(later.reminder_sent_at, null);
  assert.equal(spies.whatsapp.sent[0].content.template?.key, "recordatorio");
});

test("enlace manual de WhatsApp lleva el mensaje y el número correctos", async () => {
  const a = appointment();
  const { service } = setup([a]);
  const url = await service.manualWhatsAppLink(a.id);
  assert.ok(url.startsWith("https://wa.me/524491234567?text="));
  assert.match(decodeURIComponent(url), new RegExp(a.confirm_token));
  assert.ok(a.reminder_sent_at);
});
