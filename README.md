# Consultorio Marina Velázquez

Sistema de gestión para un consultorio de psicología: agenda con vistas de día, semana y mes, expedientes, recordatorios y confirmación de citas por WhatsApp, encuesta después de cada sesión con alertas de riesgo, documentos en PDF y finanzas.

Aplicación publicada: <https://consultorio-marina.vercel.app/>

Next.js 14 · TypeScript · Supabase (PostgreSQL) · Tailwind CSS · Framer Motion · Vercel

---

## Contenido

1. [Objetivo](#1-objetivo)
2. [Pantallas del proyecto](#2-pantallas-del-proyecto)
3. [Patrones de diseño y arquitectura MVC](#3-patrones-de-diseño-y-arquitectura-mvc)
4. [Confirmación por WhatsApp](#4-confirmación-por-whatsapp)
5. [Funcionalidades](#5-funcionalidades)
6. [Base de datos](#6-base-de-datos)
7. [Requerimientos de instalación](#7-requerimientos-de-instalación)
8. [Estructura del código](#8-estructura-del-código)
9. [Pruebas](#9-pruebas)
10. [Cumplimiento de la evaluación](#10-cumplimiento-de-la-evaluación)

---

## 1. Objetivo

Sustituir la agenda en papel y los archivos sueltos del consultorio por una sola aplicación web que:

- Organice las citas en horario de 8:00 a 20:00 (sesiones de 50 minutos), sin empalmes y respetando vacaciones o bloqueos.
- Reduzca las inasistencias: el paciente recibe un recordatorio y confirma o cancela desde un enlace o respondiendo por WhatsApp.
- Mantenga el expediente de cada paciente: datos, contacto de emergencia, notas de sesión y evolución.
- Detecte a tiempo cuando un paciente señala un riesgo en la encuesta posterior a la sesión.
- Genere justificantes, constancias y permisos escolares con membrete y cédulas profesionales.
- Lleve ingresos y gastos; cada sesión completada se registra sola como ingreso.

---

## 2. Pantallas del proyecto

Capturas de la aplicación en ejecución con datos de ejemplo.

### Agenda semanal

Cada cita ocupa el espacio de su duración y su color indica el estatus. El encabezado de cada día muestra cuántas citas hay y su ocupación. La línea naranja marca la hora actual y las franjas rayadas son horarios bloqueados.

![Agenda semanal](docs/screenshots/03-agenda-semana.png)

### Agenda mensual con conteo por día

![Agenda mensual](docs/screenshots/04-agenda-mes.png)

### Inicio: alertas de riesgo, agenda del día y citas sin confirmar

![Inicio](docs/screenshots/02-inicio.png)

### Confirmación del paciente (enlace que llega por WhatsApp)

<img src="docs/screenshots/08-confirmacion-paciente.png" alt="Confirmación desde el celular" width="320"/>

<details>
<summary>Más pantallas</summary>

**Detalle de una cita con acciones y envío de recordatorio**

![Detalle de cita](docs/screenshots/05-detalle-cita.png)

**Agendar cita: horarios ocupados deshabilitados y repetición semanal**

![Nueva cita](docs/screenshots/06-nueva-cita.png)

**Pacientes con búsqueda y filtro por estatus**

![Pacientes](docs/screenshots/07-pacientes.png)

**Encuesta post-sesión**

![Encuesta](docs/screenshots/09-encuesta.png)

**Inicio de sesión**

![Inicio de sesión](docs/screenshots/01-login.png)

**Justificante generado en PDF**

<img src="docs/screenshots/10-pdf-justificante.png" alt="Justificante PDF" width="420"/>

</details>

---

## 3. Patrones de diseño y arquitectura MVC

El proyecto aplica **las dos opciones** de la evaluación: la arquitectura **MVC** y patrones **creacionales, estructurales y de comportamiento**. La explicación completa de cada patrón, con el problema que resuelve y fragmentos de código, está en [`docs/patrones-de-diseno.md`](docs/patrones-de-diseno.md).

### Dónde se aplica cada patrón

| Categoría | Patrón | Programa (archivo) | Cómo se aplica |
|---|---|---|---|
| Arquitectura | **MVC** | Modelo: `src/types`, `src/lib/repositories`, `db/schema.sql` · Vista: `src/app/**/page.tsx`, `src/components` · Controlador: `src/app/api/**/route.ts` | Las páginas solo muestran datos; las rutas de la API validan y delegan; los repositorios hablan con PostgreSQL |
| Arquitectura | Repository | `src/lib/repositories/AppointmentRepository.ts`, `PatientRepository.ts`, `ScheduleBlockRepository.ts` | Interfaces de acceso a datos; las pruebas usan versiones en memoria |
| Creacional | **Singleton** | `src/lib/supabase/server.ts`, `client.ts` | Una sola instancia del cliente de base de datos |
| Creacional | **Factory Method** | `src/lib/pdf/DocumentTemplateFactory.ts` | Crea la plantilla de PDF según el tipo de documento |
| Creacional | **Factory** | `src/lib/notifications/ChannelFactory.ts` | Elige Meta, Twilio o ningún proveedor de WhatsApp según las variables de entorno |
| Creacional | **Builder** | `src/lib/notifications/AppointmentMessageBuilder.ts` | Arma recordatorio, encuesta y respuestas en tres formatos: correo, texto y plantilla de WhatsApp |
| Estructural | **Adapter** | `src/lib/notifications/providers/MetaCloudAdapter.ts`, `TwilioAdapter.ts` | Dos APIs de WhatsApp distintas detrás de la misma interfaz `WhatsAppProvider` |
| Estructural | **Decorator** | `src/lib/notifications/LoggedChannel.ts` | Envuelve cualquier canal y registra cada envío en `reminder_logs` |
| Estructural | **Facade** | `src/lib/appointments/AppointmentService.ts` | Una sola clase coordina agendar, reagendar, finalizar, recordar y responder por WhatsApp |
| Comportamiento | **Strategy** | `src/lib/notifications/NotificationService.ts`, `EmailChannel.ts`, `WhatsAppChannel.ts` | El canal de envío se elige en tiempo de ejecución según el paciente |
| Comportamiento | **State** | `src/lib/appointments/AppointmentState.ts` | Cada estatus de la cita define qué transiciones permite |
| Comportamiento | **Observer** | `src/lib/surveys/SurveyObserver.ts` | Al enviarse la encuesta: alerta de riesgo y sugerencia de alta |
| Comportamiento | **Command** | `src/lib/notifications/ReplyCommands.ts` | "SI" o "NO" por WhatsApp se convierten en comandos de confirmar o cancelar |
| Comportamiento | Template Method | `DocumentTemplate.render()` | Algoritmo fijo del PDF; cada subclase redefine el cuerpo |

### Diagramas

**Arquitectura MVC**

![MVC](docs/diagramas/01-mvc.png)

**Patrones creacionales**: Singleton, Factory Method, Factory y Builder

![Creacionales](docs/diagramas/02-creacionales.png)

**Patrones estructurales**: Adapter, Decorator y Facade

![Estructurales](docs/diagramas/03-estructurales.png)

**Patrones de comportamiento**: Strategy, State, Observer y Command

![Comportamiento](docs/diagramas/04-comportamiento.png)

**State: ciclo de vida de una cita**

![Estados](docs/diagramas/05-estados-cita.png)

Los archivos fuente de los diagramas (Mermaid) están en [`docs/diagramas`](docs/diagramas), junto con sus versiones PNG y SVG.

---

## 4. Confirmación por WhatsApp

![Secuencia](docs/diagramas/06-whatsapp.png)

1. **Recordatorio.** Todos los días a las 8:00 a. m., Vercel Cron llama a `/api/cron/reminders`. El Facade busca las citas de hoy y mañana sin confirmar y el Builder arma el mensaje con nombre, fecha, hora y enlace. Se envía por cada canal disponible: correo y WhatsApp con plantilla aprobada.
2. **Respuesta.** El paciente responde `SI` o `NO`, toca un botón de la plantilla o abre el enlace. Meta llama a `/api/whatsapp/webhook` (Twilio a `/api/whatsapp/twilio`). La firma se verifica con HMAC antes de procesar.
3. **Acción.** El número se compara por sus últimos 10 dígitos, así que `449-123-4567` y `+52 1 449…` son el mismo. El Command confirma o cancela la cita después de que el State valide la transición. El paciente recibe la respuesta y, si canceló, la psicóloga recibe un correo y el horario se libera.
4. **Sin API.** El botón *WhatsApp* de cada cita abre `wa.me` con el mensaje ya escrito, para enviarlo desde el teléfono del consultorio. El paciente confirma con el enlace.

La configuración de Meta y Twilio, las plantillas y una prueba con `curl` están en [`docs/instalacion.md`](docs/instalacion.md#5-whatsapp).

---

## 5. Funcionalidades

| Módulo | Qué hace |
|---|---|
| Agenda | Vistas de día, semana y mes; conteo y ocupación por día; total semanal; minicalendario; resumen del periodo (citas activas, ocupación, ingreso esperado, día más lleno) |
| Citas | Alta con horarios ocupados deshabilitados; repetición semanal de 4 a 12 sesiones; reagendar; confirmar, cancelar, reactivar, finalizar y marcar inasistencia con las reglas del State |
| Bloqueos | Horas o días completos bloqueados (comida, supervisión, vacaciones) que impiden agendar |
| Recordatorios | Automáticos el día anterior por correo y WhatsApp; manuales desde la tarjeta de la cita; bitácora de cada envío y respuesta |
| Confirmación pública | El paciente confirma o cancela sin cuenta, desde el celular |
| Pacientes | Búsqueda por nombre o teléfono, filtro por estatus, próxima cita, edición y estatus (activo, pausado, de alta). No se agenda a un paciente dado de alta |
| Expediente | Contacto y emergencia, asistencia, gráfica de evolución (bienestar y disposición al alta), notas ligadas a cada sesión e historial |
| Encuesta | Seis preguntas; si el paciente señala riesgo ve las líneas 911 y Línea de la Vida (800 911 2000) y la psicóloga recibe una alerta que queda pendiente en el inicio |
| Documentos | Justificante, constancia y permiso escolar en PDF; historial de documentos emitidos |
| Finanzas | Ingreso automático al finalizar una sesión, gastos, balance del mes, tasa de inasistencia y gráfica de seis meses |
| Seguridad | Row Level Security por psicóloga, rutas del panel protegidas, webhooks firmados, tokens UUID en enlaces públicos, datos del paciente escapados en correos |

---

## 6. Base de datos

PostgreSQL en Supabase. Script completo: [`db/schema.sql`](db/schema.sql). Datos de ejemplo: [`db/seed.sql`](db/seed.sql). Migraciones para bases existentes: [`db/migrations`](db/migrations).

![Base de datos](docs/diagramas/07-base-de-datos.png)

| Tabla | Propósito |
|---|---|
| `profiles` | Datos de la psicóloga |
| `patients` | Expediente; `phone_digits` (columna generada) permite reconocer el número que escribe por WhatsApp |
| `appointments` | Citas; restricción `EXCLUDE` que impide empalmes y `CHECK` de horario en hora de Ciudad de México |
| `schedule_blocks` | Horarios bloqueados |
| `session_notes` | Notas clínicas, opcionalmente ligadas a una cita |
| `session_surveys` | Encuesta, una por cita; `reviewed_at` marca la alerta como atendida |
| `finance_entries` | Ingresos y gastos; un solo ingreso automático por cita |
| `issued_documents` | PDFs emitidos |
| `reminder_logs` | Envíos y respuestas por correo y WhatsApp |

### Operaciones CRUD (ABCD)

| Operación | Repositorio | Endpoint |
|---|---|---|
| Alta | `create()` | `POST /api/patients`, `POST /api/appointments`, `POST /api/blocks` |
| Consulta | `findAll()`, `findById()`, `findByDateRange()` | `GET /api/patients`, `GET /api/appointments?from=&to=` |
| Cambio | `update()`, `updateStatus()` | `PATCH /api/patients/[id]`, `PATCH /api/appointments/[id]` |
| Baja | `delete()` | `DELETE /api/patients/[id]`, `DELETE /api/appointments/[id]`, `DELETE /api/blocks/[id]` |

---

## 7. Requerimientos de instalación

**Software**

- Node.js 18.18 o superior (recomendado 20 LTS) y npm
- Git
- Navegador actualizado (Chrome, Edge, Firefox o Safari)

**Servicios** (todos tienen plan gratuito)

- Supabase: base de datos y autenticación (obligatorio)
- Vercel: publicación y recordatorio diario
- Resend: correos (opcional)
- Meta WhatsApp Cloud API o Twilio: WhatsApp automático (opcional; sin ellos funciona el envío manual)

**Pasos**

```bash
git clone https://github.com/TU_USUARIO/consultorio-marina.git
cd consultorio-marina
npm install
cp .env.example .env.local     # llenar las variables de Supabase
# Supabase › SQL Editor: ejecutar db/schema.sql (y opcionalmente db/seed.sql)
# Supabase › Authentication › Users: crear el usuario de la psicóloga
npm run dev                    # http://localhost:3000
```

La guía completa, con todas las variables de entorno, el despliegue en Vercel, la configuración de WhatsApp y la solución de problemas, está en [`docs/instalacion.md`](docs/instalacion.md).

---

## 8. Estructura del código

```text
src/
├── app/
│   ├── api/                       Controladores (MVC)
│   │   ├── appointments/          alta, consulta, cambio de estatus, reagendar, finalizar, recordatorio
│   │   ├── blocks/                bloqueos de agenda
│   │   ├── confirm/[token]/       confirmación o cancelación pública
│   │   ├── cron/reminders/        recordatorio diario
│   │   ├── whatsapp/              webhooks de Meta y Twilio
│   │   ├── survey/, surveys/      encuesta y revisión de alertas
│   │   └── patients/, finance/, session-notes/, pdf/
│   ├── dashboard/                 Vistas del panel
│   ├── confirmar/, encuesta/      Vistas públicas para el paciente
│   └── page.tsx                   Inicio de sesión
├── components/                    Vistas reutilizables (calendar/: agenda)
├── lib/
│   ├── appointments/              Facade y State
│   ├── notifications/             Strategy, Adapter, Decorator, Builder, Factory, Command, webhooks
│   ├── surveys/                   Observer
│   ├── repositories/              Repository (Modelo)
│   ├── pdf/                       Factory Method y Template Method
│   ├── supabase/                  Singleton
│   ├── calendar/                  Cálculos de la agenda
│   └── utils/                     Zona horaria, horarios, teléfonos
├── types/                         Modelo de dominio
└── middleware.ts                  Protección de rutas
db/                                Esquema, datos de ejemplo y migraciones
docs/                              Instalación, patrones, diagramas y capturas
tests/                             Pruebas automáticas
```

---

## 9. Pruebas

```bash
npm test
```

34 pruebas con el runner nativo de Node (`node:test` vía `tsx`), sin base de datos ni servicios externos:

- **Dominio**: conversión de zona horaria, horarios ocupados, acomodo de citas encimadas, bloqueos, transiciones del State, normalización de teléfonos.
- **WhatsApp**: mensajes del Builder, cuerpo exacto de las peticiones a Meta y Twilio, autorización del paciente, bitácora del Decorator, selección del proveedor en la Factory, interpretación de respuestas, lectura de webhooks y verificación de firmas.
- **Agenda (Facade)**: empalmes, citas en el pasado o fuera de horario, citas recurrentes con semanas omitidas, reagendar, finalizar con ingreso y encuesta, y el flujo completo de respuesta por WhatsApp (SI, NO, botón con token, texto desconocido, número sin citas).

---

## 10. Cumplimiento de la evaluación

| # | Requisito | Dónde |
|---|---|---|
| 1 | Patrones de diseño creacionales, estructurales y de comportamiento, o MVC | Ambos. [Sección 3](#3-patrones-de-diseño-y-arquitectura-mvc) y [`docs/patrones-de-diseno.md`](docs/patrones-de-diseno.md) |
| 2 | Diagramas de los patrones, explicación y programa donde se aplica | [Sección 3](#3-patrones-de-diseño-y-arquitectura-mvc): tabla con archivo por patrón y cinco diagramas; detalle en [`docs/patrones-de-diseno.md`](docs/patrones-de-diseno.md) |
| 3 | 2 o 3 pantallas del proyecto corriendo | [Sección 2](#2-pantallas-del-proyecto): cuatro principales y seis adicionales |
| 4 | Código y documentación | `src/`, `db/`, `tests/` y `docs/` |
| 5 | Requerimientos de instalación | [Sección 7](#7-requerimientos-de-instalación) y [`docs/instalacion.md`](docs/instalacion.md) |
