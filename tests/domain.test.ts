import { test } from "node:test";
import assert from "node:assert/strict";
import { zonedToUtcISO, zonedParts, dayRangeUtc, monthGridDates, startOfWeek, isValidDateStr, addMonths } from "../src/lib/utils/timezone";
import { buildDaySlots, SLOTS_PER_DAY } from "../src/lib/utils/schedule";
import { layoutDay, summarize, groupByDate, layoutBlocks } from "../src/lib/calendar/calendar";
import { stateFor, InvalidTransitionError } from "../src/lib/appointments/AppointmentState";
import { nationalNumber, toWhatsAppNumber, samePhone, waMeLink } from "../src/lib/utils/phone";
import { escapeHtml } from "../src/lib/utils/html";
import { appointment } from "./helpers";

test("convierte hora de CDMX a UTC y de regreso", () => {
  assert.equal(zonedToUtcISO("2026-12-08", "09:00"), "2026-12-08T15:00:00.000Z");
  assert.equal(zonedToUtcISO("2026-07-08", "19:40"), "2026-07-09T01:40:00.000Z");
  const p = zonedParts("2026-12-09T01:40:00.000Z");
  assert.equal(p.date, "2026-12-08");
  assert.equal(p.time, "19:40");
  assert.deepEqual(dayRangeUtc("2026-12-08"), { start: "2026-12-08T06:00:00.000Z", end: "2026-12-09T06:00:00.000Z" });
});

test("aritmética de fechas del calendario", () => {
  assert.equal(startOfWeek("2026-12-08"), "2026-12-06");
  const grid = monthGridDates("2026-12-08");
  assert.equal(grid.length, 42);
  assert.equal(grid[0], "2026-11-29");
  assert.equal(addMonths("2026-01-31", 1), "2026-02-01");
  assert.ok(!isValidDateStr("2026-02-30"));
});

test("horarios del día y traslapes", () => {
  assert.equal(SLOTS_PER_DAY, 15);
  const a = appointment({ scheduled_at: zonedToUtcISO("2026-12-08", "09:30") });
  const taken = buildDaySlots("2026-12-08", [a]).filter((s) => s.taken).map((s) => s.time);
  assert.deepEqual(taken, ["08:50", "09:40"]);
  const cancelled = appointment({ scheduled_at: zonedToUtcISO("2026-12-08", "12:10"), status: "cancelada" });
  assert.equal(buildDaySlots("2026-12-08", [cancelled]).filter((s) => s.taken).length, 0);
});

test("acomodo de citas encimadas en columnas", () => {
  const list = [
    appointment({ scheduled_at: zonedToUtcISO("2026-12-08", "08:50") }),
    appointment({ scheduled_at: zonedToUtcISO("2026-12-08", "09:00"), status: "cancelada" }),
    appointment({ scheduled_at: zonedToUtcISO("2026-12-08", "12:10") }),
  ];
  const laid = layoutDay(list);
  assert.deepEqual(laid.map((e) => `${e.col}/${e.cols}`), ["0/2", "1/2", "0/1"]);
  const summary = summarize(["2026-12-08"], groupByDate(list));
  assert.equal(summary.byStatus.cancelada, 1);
  assert.equal(summary.expectedIncome, 1400);
  assert.equal(summary.busiestDay?.count, 2);
});

test("bloqueos dentro del horario visible", () => {
  const block = { id: "b", doctor_id: "d", created_at: "", reason: "Curso", starts_at: zonedToUtcISO("2026-12-08", "13:00"), ends_at: zonedToUtcISO("2026-12-08", "15:00") };
  const [b] = layoutBlocks([block], "2026-12-08");
  assert.equal(b.top, 300);
  assert.equal(b.height, 120);
  assert.equal(layoutBlocks([block], "2026-12-09").length, 0);
});

test("State: transiciones permitidas según estatus y hora", () => {
  const future = { startsAt: new Date("2026-12-10T16:00:00Z"), now: new Date("2026-12-08T16:00:00Z") };
  const past = { startsAt: new Date("2026-12-08T15:00:00Z"), now: new Date("2026-12-08T16:00:00Z") };
  assert.deepEqual(stateFor("agendada").availableTransitions(future), ["confirmada", "cancelada"]);
  assert.deepEqual(stateFor("agendada").availableTransitions(past), ["completada", "no_asistio", "cancelada"]);
  assert.deepEqual(stateFor("cancelada").availableTransitions(future), ["agendada"]);
  assert.deepEqual(stateFor("completada").availableTransitions(past), []);
  assert.throws(() => stateFor("completada").transitionTo("cancelada", past), InvalidTransitionError);
  assert.equal(stateFor("cancelada").blocksSchedule, false);
});

test("normaliza teléfonos mexicanos para WhatsApp", () => {
  assert.equal(nationalNumber("449-123-4567"), "4491234567");
  assert.equal(nationalNumber("+52 1 449 123 4567"), "4491234567");
  assert.equal(nationalNumber("5214491234567"), "4491234567");
  assert.equal(toWhatsAppNumber("(449) 123 4567", "52"), "524491234567");
  assert.equal(toWhatsAppNumber("123", "52"), null);
  assert.ok(samePhone("5214491234567", "449 123 4567"));
  assert.equal(waMeLink("449 123 4567", "Hola Ana"), "https://wa.me/524491234567?text=Hola%20Ana");
});

test("escapa HTML en correos", () => {
  assert.equal(escapeHtml(`<a href="x">'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&lt;/a&gt;");
});
