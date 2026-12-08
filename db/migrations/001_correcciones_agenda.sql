create extension if not exists btree_gist;

create or replace function appointment_range(starts_at timestamptz, minutes int)
returns tstzrange
language sql
immutable
as $$ select tstzrange(starts_at, starts_at + make_interval(mins => minutes), '[)') $$;

alter table appointments
  drop constraint if exists chk_duration_range;
alter table appointments
  add constraint chk_duration_range check (duration_minutes between 10 and 240);

alter table appointments
  drop constraint if exists no_overlapping_appointments;
alter table appointments
  add constraint no_overlapping_appointments
  exclude using gist (
    doctor_id with =,
    appointment_range(scheduled_at, duration_minutes) with &&
  ) where (status <> 'cancelada');

create unique index if not exists idx_surveys_one_per_appointment
  on session_surveys (appointment_id);
