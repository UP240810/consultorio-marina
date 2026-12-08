insert into profiles (id, full_name, professional_license, masters_license, specialty)
values ('<TU_USER_ID>', 'Marina Velázquez Tristán', '13619201', '9718535',
        'Psicología Cognitivo-Conductual | Terapia Gestalt')
on conflict (id) do nothing;

insert into patients (doctor_id, full_name, birth_date, occupation, phone, email,
                      emergency_contact_name, emergency_contact_phone, current_medication, status, whatsapp_opt_in)
values
  ('<TU_USER_ID>', 'Ana Sofía Ramírez López', '2001-03-14', 'Estudiante', '449 123 4567',
   'ana.ramirez@example.com', 'Laura Ramírez', '449 765 4321', 'Ninguna', 'activo', true),
  ('<TU_USER_ID>', 'Diego Hernández Ruiz', '1995-07-02', 'Contador', '449 234 5678',
   'diego.hernandez@example.com', 'Marta Ruiz', '449 876 5432', 'Sertralina 50 mg', 'activo', true),
  ('<TU_USER_ID>', 'Valeria Gómez Torres', '1988-11-21', 'Docente', '449 345 6789',
   'valeria.gomez@example.com', 'Raúl Gómez', '449 987 6543', null, 'activo', true),
  ('<TU_USER_ID>', 'Luis Fernando Castillo', '1979-01-30', 'Ingeniero', '449 456 7890',
   null, 'Patricia Castillo', '449 098 7654', null, 'activo', false),
  ('<TU_USER_ID>', 'Mariana Ortiz Díaz', '2006-05-09', 'Estudiante de preparatoria', '449 567 8901',
   'mariana.ortiz@example.com', 'Elena Díaz', '449 109 8765', null, 'activo', true),
  ('<TU_USER_ID>', 'Jorge Méndez Salas', '1969-09-17', 'Comerciante', '449 678 9012',
   'jorge.mendez@example.com', 'Rocío Salas', '449 210 9876', 'Clonazepam 0.5 mg', 'pausado', true);

insert into appointments (doctor_id, patient_id, scheduled_at, duration_minutes, status, price, confirmed_at, reminder_sent_at)
select
  '<TU_USER_ID>',
  p.id,
  (d::date + s.t) at time zone 'America/Mexico_City',
  50,
  case
    when (d::date + s.t) < (now() at time zone 'America/Mexico_City')
      then (array['completada', 'completada', 'completada', 'no_asistio', 'cancelada'])[1 + (extract(day from d)::int + s.n) % 5]
    else (array['agendada', 'confirmada', 'confirmada'])[1 + (extract(day from d)::int + s.n) % 3]
  end,
  700,
  null,
  null
from generate_series(
       date_trunc('month', current_date),
       date_trunc('month', current_date) + interval '1 month - 1 day',
       interval '1 day'
     ) as d
cross join (values (1, time '08:50'), (2, time '10:30'), (3, time '12:10'), (4, time '16:20'), (5, time '18:00')) as s(n, t)
cross join lateral (
  select id from patients
  where doctor_id = '<TU_USER_ID>' and status = 'activo'
  order by full_name
  offset ((extract(day from d)::int + s.n) % 5) limit 1
) as p
where extract(dow from d) between 1 and 6
  and s.n <= 1 + (extract(day from d)::int * 7) % 5;

update appointments
   set confirmed_at = created_at, reminder_sent_at = created_at
 where doctor_id = '<TU_USER_ID>' and status = 'confirmada';

insert into finance_entries (doctor_id, kind, concept, amount, appointment_id, entry_date)
select a.doctor_id, 'ingreso', 'Sesión · ' || p.full_name, a.price, a.id,
       (a.scheduled_at at time zone 'America/Mexico_City')::date
from appointments a
join patients p on p.id = a.patient_id
where a.doctor_id = '<TU_USER_ID>' and a.status = 'completada' and a.price > 0;

insert into finance_entries (doctor_id, kind, concept, amount, entry_date)
values
  ('<TU_USER_ID>', 'gasto', 'Renta del consultorio', 6500, date_trunc('month', current_date)::date),
  ('<TU_USER_ID>', 'gasto', 'Material de evaluación', 1200, date_trunc('month', current_date)::date + 4),
  ('<TU_USER_ID>', 'gasto', 'Internet y teléfono', 650, date_trunc('month', current_date)::date + 9);

insert into session_surveys (appointment_id, patient_id, doctor_id, mood_answers, discharge_readiness, risk_factor, risk_factor_detail, reviewed_at, created_at)
select
  a.id,
  a.patient_id,
  a.doctor_id,
  jsonb_build_object(
    'estado_animo', (array['Bajo', 'Estable', 'Bueno', 'Bueno', 'Muy bueno'])[1 + (row_number() over w)::int % 5],
    'nivel_ansiedad', (array['Alto', 'Moderado', 'Moderado', 'Bajo', 'Bajo'])[1 + (row_number() over w)::int % 5],
    'apertura', (array['Neutral', 'Cómodo', 'Cómodo', 'Muy cómodo', 'Cómodo'])[1 + (row_number() over w)::int % 5],
    'sueno', (array['Regular', 'Regular', 'Bueno', 'Bueno', 'Muy bueno'])[1 + (row_number() over w)::int % 5]
  ),
  least(10, 3 + (row_number() over w)::int),
  false,
  null,
  a.scheduled_at + interval '2 hours',
  a.scheduled_at + interval '2 hours'
from appointments a
where a.doctor_id = '<TU_USER_ID>' and a.status = 'completada'
window w as (partition by a.patient_id order by a.scheduled_at);

update session_surveys
   set risk_factor = true,
       risk_factor_detail = 'Esta semana me he sentido muy rebasada y me cuesta dormir.',
       reviewed_at = null
 where id = (
   select s.id from session_surveys s
   where s.doctor_id = '<TU_USER_ID>'
   order by s.created_at desc
   limit 1
 );

insert into schedule_blocks (doctor_id, starts_at, ends_at, reason)
values (
  '<TU_USER_ID>',
  ((date_trunc('week', current_date) + interval '11 days')::date + time '13:00') at time zone 'America/Mexico_City',
  ((date_trunc('week', current_date) + interval '11 days')::date + time '16:00') at time zone 'America/Mexico_City',
  'Supervisión clínica'
);
