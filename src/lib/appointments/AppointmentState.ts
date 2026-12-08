import type { AppointmentStatus } from "@/types";

export interface StateContext {
  startsAt: Date;
  now: Date;
}

export class InvalidTransitionError extends Error {
  constructor(from: AppointmentStatus, to: AppointmentStatus) {
    super(`No se puede pasar una cita de "${STATUS_LABELS[from]}" a "${STATUS_LABELS[to]}".`);
    this.name = "InvalidTransitionError";
  }
}

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  agendada: "Agendada",
  confirmada: "Confirmada",
  completada: "Completada",
  no_asistio: "No asistió",
  cancelada: "Cancelada",
};

export abstract class AppointmentState {
  abstract readonly status: AppointmentStatus;
  protected abstract readonly targets: AppointmentStatus[];

  get label(): string {
    return STATUS_LABELS[this.status];
  }

  get blocksSchedule(): boolean {
    return true;
  }

  get isFinal(): boolean {
    return this.targets.length === 0;
  }

  get canReschedule(): boolean {
    return false;
  }

  canTransitionTo(target: AppointmentStatus, ctx: StateContext): boolean {
    if (!this.targets.includes(target)) return false;
    const started = ctx.startsAt.getTime() <= ctx.now.getTime();
    if (target === "completada" || target === "no_asistio") return started;
    if (target === "confirmada" || target === "agendada") return !started;
    return true;
  }

  transitionTo(target: AppointmentStatus, ctx: StateContext): AppointmentState {
    if (!this.canTransitionTo(target, ctx)) throw new InvalidTransitionError(this.status, target);
    return stateFor(target);
  }

  availableTransitions(ctx: StateContext): AppointmentStatus[] {
    return this.targets.filter((t) => this.canTransitionTo(t, ctx));
  }
}

class AgendadaState extends AppointmentState {
  readonly status = "agendada" as const;
  protected readonly targets: AppointmentStatus[] = ["confirmada", "completada", "no_asistio", "cancelada"];
  get canReschedule() {
    return true;
  }
}

class ConfirmadaState extends AppointmentState {
  readonly status = "confirmada" as const;
  protected readonly targets: AppointmentStatus[] = ["completada", "no_asistio", "cancelada"];
  get canReschedule() {
    return true;
  }
}

class CompletadaState extends AppointmentState {
  readonly status = "completada" as const;
  protected readonly targets: AppointmentStatus[] = [];
}

class NoAsistioState extends AppointmentState {
  readonly status = "no_asistio" as const;
  protected readonly targets: AppointmentStatus[] = [];
}

class CanceladaState extends AppointmentState {
  readonly status = "cancelada" as const;
  protected readonly targets: AppointmentStatus[] = ["agendada"];
  get blocksSchedule() {
    return false;
  }
  get canReschedule() {
    return true;
  }
}

const STATES: Record<AppointmentStatus, AppointmentState> = {
  agendada: new AgendadaState(),
  confirmada: new ConfirmadaState(),
  completada: new CompletadaState(),
  no_asistio: new NoAsistioState(),
  cancelada: new CanceladaState(),
};

export function stateFor(status: AppointmentStatus): AppointmentState {
  return STATES[status];
}
