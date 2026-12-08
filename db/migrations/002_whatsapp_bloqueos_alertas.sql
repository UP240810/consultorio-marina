alter table patients
  add column if not exists whatsapp_opt_in boolean not null default true;

alter table patients
  add column if not exists phone_digits text generated always as (regexp_replace(phone, '\D', '', 'g')) stored;

create index if not exists idx_patients_phone_digits on patients (phone_digits);

alter table session_surveys
  add column if not exists reviewed_at timestamptz;

create index if not exists idx_surveys_pending_risk
  on session_surveys (doctor_id, created_at desc)
  where risk_factor = true and reviewed_at is null;

create table if not exists schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references auth.users (id) default auth.uid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_at timestamptz not null default now(),
  constraint chk_block_range check (ends_at > starts_at)
);

create index if not exists idx_blocks_doctor_range on schedule_blocks (doctor_id, starts_at, ends_at);

alter table schedule_blocks enable row level security;

drop policy if exists "schedule_blocks: solo la doctora dueña" on schedule_blocks;
create policy "schedule_blocks: solo la doctora dueña" on schedule_blocks
  for all using (auth.uid() = doctor_id) with check (auth.uid() = doctor_id);

alter table reminder_logs drop constraint if exists reminder_logs_channel_check;
alter table reminder_logs
  add constraint reminder_logs_channel_check check (channel in ('email', 'sms', 'whatsapp', 'whatsapp_manual'));

alter table reminder_logs drop constraint if exists reminder_logs_status_check;
alter table reminder_logs
  add constraint reminder_logs_status_check check (status in ('enviado', 'fallido', 'recibido'));

drop policy if exists "reminder_logs: insertar via cita propia" on reminder_logs;
create policy "reminder_logs: insertar via cita propia" on reminder_logs
  for insert with check (
    exists (
      select 1 from appointments a
      where a.id = reminder_logs.appointment_id and a.doctor_id = auth.uid()
    )
  );

create unique index if not exists idx_finance_one_income_per_appointment
  on finance_entries (appointment_id)
  where kind = 'ingreso' and appointment_id is not null;
