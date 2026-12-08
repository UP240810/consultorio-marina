<div align="center">

# Consultorio Marina Velázquez Tristán

### Sistema de gestión clínica para un consultorio de psicología

Agenda · Expedientes · Recordatorios por correo · Encuestas post‑sesión · Documentos en PDF · Finanzas

<br/>

[![Demo en vivo](https://img.shields.io/badge/Demo_en_vivo-Abrir_aplicación-6D28D9?style=for-the-badge)](https://consultorio-marina.vercel.app/)

<br/>

![Next.js](https://img.shields.io/badge/Next.js_14-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![POO](https://img.shields.io/badge/Programación_Orientada_a_Objetos-6D28D9?style=flat-square)

**Aplicación publicada:** <https://consultorio-marina.vercel.app/>

</div>

---

## Contenido

1. [Objetivo del proyecto](#1-objetivo-del-proyecto)
2. [Funcionalidades](#2-funcionalidades)
3. [Arquitectura](#3-arquitectura)
4. [Diagrama de clases](#4-diagrama-de-clases)
5. [Diagrama de base de datos](#5-diagrama-de-base-de-datos-relación-entre-tablas)
6. [Los 4 pilares de la POO](#6-los-4-pilares-de-la-poo)
7. [Conexión a la base de datos: CRUD / ABCD](#7-conexión-a-la-base-de-datos-crud--abcd)
8. [Estructura de la base de datos](#8-estructura-de-la-base-de-datos)
9. [Capturas de la corrida](#9-capturas-de-la-corrida)
10. [Instalación y ejecución](#10-instalación-y-ejecución)
11. [Estructura del repositorio](#11-estructura-del-repositorio)
12. [Cumplimiento de la entrega](#12-cumplimiento-de-la-entrega)

---

## 1. Objetivo del proyecto

Construir un sistema real de administración para un consultorio de psicología que reemplace la agenda en papel y los archivos sueltos, centralizando en una sola aplicación web:

- La agenda clínica con horario de atención (08:00–20:00, sesiones de 50 min).
- El expediente de cada paciente (datos, contacto de emergencia, medicación, notas de sesión).
- El ciclo completo de una cita: agendar → recordatorio por correo con enlace único → confirmación del paciente → atención → encuesta post‑sesión con detección de factor de riesgo.
- Documentos oficiales en PDF (justificante, constancia y permiso escolar) con membrete y cédulas profesionales.
- Control financiero de ingresos y gastos, con estadísticas mensuales.

Todo se guarda en una base de datos relacional real (PostgreSQL en Supabase) con autenticación y *Row Level Security*, y el código está organizado con programación orientada a objetos y patrones de diseño.

---

## 2. Funcionalidades

| Módulo | Qué hace |
|---|---|
| **Acceso** | Inicio de sesión con Supabase Auth y recuperación de contraseña. Rutas del panel protegidas por *middleware*. |
| **Pacientes** | Alta, consulta, modificación y baja de pacientes. Notas de sesión por paciente. |
| **Agenda y citas** | Agendar citas validando horario (en la API **y** con un `CHECK` en la BD), cambiar estatus, eliminar. |
| **Recordatorios** | Tarea programada diaria (*cron* de Vercel) que envía por correo (Resend) un enlace de confirmación con token único. |
| **Confirmación pública** | El paciente confirma desde `/confirmar/[token]` **sin crear cuenta**. |
| **Encuesta post‑sesión** | Al finalizar la cita se envía la encuesta; si marca factor de riesgo, un *Observer* envía una alerta. |
| **Documentos PDF** | Justificante, constancia y permiso escolar generados con `pdf-lib`. |
| **Finanzas y estadísticas** | Ingresos/gastos, balance mensual y gráfica de los últimos 6 meses. |

---

## 3. Arquitectura

```mermaid
flowchart TB
    subgraph CLIENTE["Cliente (navegador)"]
        UI["Next.js App Router · React · Tailwind · Framer Motion"]
    end

    subgraph PRESENTACION["Presentación"]
        PAGES["app/ — páginas del panel"]
        COMP["components/ — UI reutilizable"]
        API["app/api/* — API Routes (REST)"]
    end

    subgraph DOMINIO["Aplicación / Dominio"]
        REPO["Repositories<br/>(Patient, Appointment)"]
        SVC["Services<br/>(Statistics, Notification, Survey)"]
        PAT["Patrones<br/>Strategy · Observer · Factory Method"]
    end

    subgraph DATOS["Persistencia"]
        SINGLE["Clientes Supabase (Singleton)"]
        PG[("PostgreSQL + Row Level Security")]
    end

    EXT1["Resend (correo)"]
    EXT2["⏰ Vercel Cron"]

    UI -->|HTTPS| PAGES
    UI --> COMP
    PAGES --> API
    COMP --> API
    API --> REPO
    API --> SVC
    SVC --> PAT
    REPO --> SINGLE
    SVC --> SINGLE
    SINGLE --> PG
    PAT --> EXT1
    EXT2 -->|/api/cron/reminders| API
```

### Ciclo de vida de una cita

```mermaid
stateDiagram-v2
    direction LR
    [*] --> agendada: Alta de la cita
    agendada --> confirmada: El paciente confirma<br/>con su enlace único
    agendada --> cancelada
    confirmada --> cancelada
    confirmada --> completada: Se finaliza la cita<br/>(se envía la encuesta)
    confirmada --> no_asistio
    completada --> [*]
    cancelada --> [*]
    no_asistio --> [*]
```

---

## 4. Diagrama de clases

Archivo fuente (PlantUML): [`diagrams/class-diagram.puml`](diagrams/class-diagram.puml). Abajo, el mismo modelo dividido en cuatro vistas para que se lean bien en GitHub.

### 4.1 Modelo de dominio

```mermaid
classDiagram
    direction LR
    class Patient {
        <<interface>>
        +id : string
        +full_name : string
        +birth_date : string
        +phone : string
        +emergency_contact_name : string
        +emergency_contact_phone : string
        +current_medication : string
        +status : PatientStatus
    }
    class Appointment {
        <<interface>>
        +id : string
        +patient_id : string
        +scheduled_at : string
        +duration_minutes : number
        +status : AppointmentStatus
        +confirm_token : string
        +price : number
    }
    class SessionNote {
        <<interface>>
        +content : string
    }
    class SessionSurvey {
        <<interface>>
        +discharge_readiness : number
        +risk_factor : boolean
        +risk_factor_detail : string
    }
    class FinanceEntry {
        <<interface>>
        +kind : FinanceKind
        +concept : string
        +amount : number
    }
    class DocumentRequest {
        <<interface>>
        +document_type : DocumentType
        +patient_name : string
        +period_start : string
    }

    Patient "1" --> "*" Appointment : agenda
    Patient "1" --> "*" SessionNote : acumula
    Appointment "1" --> "*" SessionSurvey : genera
    Appointment "0..1" --> "*" FinanceEntry : produce
```

### 4.2 Persistencia: Repository + Singleton

```mermaid
classDiagram
    direction LR
    class IPatientRepository {
        <<interface>>
        +findAll()
        +findById(id)
        +create(data)
        +update(id, data)
        +delete(id)
    }
    class SupabasePatientRepository {
        -db : SupabaseClient
    }
    class IAppointmentRepository {
        <<interface>>
        +findByDateRange(from, to)
        +findById(id)
        +findByToken(token)
        +create(data)
        +updateStatus(id, status)
        +confirmByToken(token)
        +markReminderSent(id)
        +delete(id)
    }
    class SupabaseAppointmentRepository {
        -db : SupabaseClient
    }
    class SupabaseClients {
        <<singleton>>
        -adminClient
        -browserClient
        +getSupabaseServerClient()
        +getSupabaseAdminClient()
        +getSupabaseBrowserClient()
    }

    IPatientRepository <|.. SupabasePatientRepository
    IAppointmentRepository <|.. SupabaseAppointmentRepository
    SupabasePatientRepository ..> SupabaseClients : recibe el cliente
    SupabaseAppointmentRepository ..> SupabaseClients : recibe el cliente
```

### 4.3 Documentos PDF: herencia + Factory Method

```mermaid
classDiagram
    direction TB
    class DocumentTemplate {
        <<abstract>>
        #title : string
        #buildBody(req)* string[]
        +render(req) Uint8Array
    }
    class JustificanteTemplate {
        #title
        #buildBody(req)
    }
    class ConstanciaTemplate {
        #title
        #buildBody(req)
    }
    class PermisoEscolarTemplate {
        #title
        #buildBody(req)
    }
    class DocumentTemplateFactory {
        +create(type)$ DocumentTemplate
    }

    DocumentTemplate <|-- JustificanteTemplate
    DocumentTemplate <|-- ConstanciaTemplate
    DocumentTemplate <|-- PermisoEscolarTemplate
    DocumentTemplateFactory ..> DocumentTemplate : crea
```

### 4.4 Notificaciones y encuestas: Strategy + Observer

```mermaid
classDiagram
    direction LR
    class NotificationChannel {
        <<interface>>
        +send(to, subject, message)
    }
    class EmailChannel
    class WhatsAppChannel
    class NotificationService {
        -channel : NotificationChannel
        +setChannel(channel)
        +notify(to, subject, message)
    }
    class SurveyObserver {
        <<interface>>
        +onSurveySubmitted(survey, patient)
    }
    class RiskAlertObserver
    class StatisticsObserver
    class SurveyService {
        -observers : SurveyObserver[]
        +subscribe(observer)
        +notifyAll(survey, patient)
    }

    NotificationChannel <|.. EmailChannel
    NotificationChannel <|.. WhatsAppChannel
    NotificationService o-- NotificationChannel
    SurveyObserver <|.. RiskAlertObserver
    SurveyObserver <|.. StatisticsObserver
    SurveyService o-- SurveyObserver
    RiskAlertObserver --> NotificationService
```

---

## 5. Diagrama de base de datos (relación entre tablas)

Archivo fuente (PlantUML): [`diagrams/database-diagram.puml`](diagrams/database-diagram.puml).

```mermaid
erDiagram
    auth_users ||--o| profiles : "perfil"
    auth_users ||--o{ patients : "atiende"
    auth_users ||--o{ appointments : "agenda"
    auth_users ||--o{ session_notes : "escribe"
    auth_users ||--o{ session_surveys : "recibe"
    auth_users ||--o{ finance_entries : "registra"
    auth_users ||--o{ issued_documents : "emite"
    patients ||--o{ appointments : "tiene"
    patients ||--o{ session_notes : "acumula"
    patients ||--o{ session_surveys : "responde"
    patients ||--o{ issued_documents : "recibe"
    appointments |o--o{ session_notes : "genera"
    appointments ||--o{ session_surveys : "genera"
    appointments ||--o{ reminder_logs : "notifica"
    appointments |o--o{ finance_entries : "produce"

    auth_users {
        uuid id PK
        text email
    }
    profiles {
        uuid id PK, FK
        text full_name
        text professional_license
        text masters_license
        text specialty
    }
    patients {
        uuid id PK
        uuid doctor_id FK
        text full_name
        date birth_date
        text phone
        text emergency_contact_name
        text emergency_contact_phone
        text status
    }
    appointments {
        uuid id PK
        uuid doctor_id FK
        uuid patient_id FK
        timestamptz scheduled_at
        int duration_minutes
        text status
        uuid confirm_token
        numeric price
    }
    session_notes {
        uuid id PK
        uuid appointment_id FK
        uuid patient_id FK
        uuid doctor_id FK
        text content
    }
    session_surveys {
        uuid id PK
        uuid appointment_id FK
        uuid patient_id FK
        uuid doctor_id FK
        jsonb mood_answers
        smallint discharge_readiness
        boolean risk_factor
    }
    finance_entries {
        uuid id PK
        uuid doctor_id FK
        uuid appointment_id FK
        text kind
        numeric amount
        date entry_date
    }
    issued_documents {
        uuid id PK
        uuid doctor_id FK
        uuid patient_id FK
        text document_type
        date period_start
        date period_end
    }
    reminder_logs {
        uuid id PK
        uuid appointment_id FK
        text channel
        text status
    }
```

---

## 6. Los 4 pilares de la POO

| Pilar | Dónde se aplica | Archivo |
|---|---|---|
| **Abstracción** | Interfaces que ocultan el “cómo”: `IPatientRepository`, `IAppointmentRepository`, `NotificationChannel`, `SurveyObserver` y la clase abstracta `DocumentTemplate`. | `src/lib/repositories/` · `src/lib/patterns/` · `src/lib/pdf/` |
| **Encapsulación** | Atributos `private`/`protected`, clientes de BD en variables de módulo no exportadas (Singleton) y repositorios que esconden todo el acceso a Supabase. | `src/lib/supabase/` · `src/lib/repositories/` |
| **Herencia** | `JustificanteTemplate`, `ConstanciaTemplate` y `PermisoEscolarTemplate` **extienden** `DocumentTemplate` y reutilizan su membrete, firma y pie de página. | `src/lib/pdf/DocumentTemplateFactory.ts` |
| **Polimorfismo** | Un mismo mensaje, distintos comportamientos: `render()` / `buildBody()` según la subclase, `send()` según el canal, `onSurveySubmitted()` según el observador. | todo `src/lib/` |

### Abstracción

El resto de la app trabaja con `IPatientRepository`, sin saber que debajo hay Supabase o SQL.

```ts
// src/lib/repositories/PatientRepository.ts
export interface IPatientRepository {
  findAll(): Promise<Patient[]>;
  findById(id: string): Promise<Patient | null>;
  create(data: Omit<Patient, "id" | "doctor_id" | "created_at" | "updated_at">): Promise<Patient>;
  update(id: string, data: Partial<Patient>): Promise<Patient>;
  delete(id: string): Promise<void>;
}
```

### Encapsulación

El cliente con permisos de administrador vive en una variable privada del módulo; nadie puede crearlo por otra vía y solo se accede por la función pública.

```ts
// src/lib/supabase/server.ts
let adminClient: ReturnType<typeof createClient<any>> | null = null;   // privado al módulo

export function getSupabaseAdminClient() {
  if (!adminClient) {
    adminClient = createClient<any>(url, serviceRoleKey, { auth: { persistSession: false } });
  }
  return adminClient;
}
```

```ts
// src/lib/repositories/PatientRepository.ts
export class SupabasePatientRepository implements IPatientRepository {
  constructor(private readonly db: SupabaseClient) {}   // estado interno oculto
  // ...
}
```

### Herencia

La clase base abstracta arma el PDF **una sola vez** (patrón *Template Method*); cada subclase solo aporta lo que cambia.

```ts
// src/lib/pdf/DocumentTemplateFactory.ts
export abstract class DocumentTemplate {
  protected abstract readonly title: string;
  protected abstract buildBody(req: DocumentRequest): string[];

  async render(req: DocumentRequest): Promise<Uint8Array> {
    // membrete + título + this.buildBody(req) + firma + pie de página
  }
}

export class JustificanteTemplate extends DocumentTemplate {
  protected readonly title = "JUSTIFICANTE DE ATENCIÓN PSICOLÓGICA";
  protected buildBody(req: DocumentRequest): string[] { /* párrafos del justificante */ }
}
export class ConstanciaTemplate extends DocumentTemplate { /* ... */ }
export class PermisoEscolarTemplate extends DocumentTemplate { /* ... */ }
```

### Polimorfismo

La API llama a `render()` sin saber qué subclase recibió; la fábrica decide cuál instanciar.

```ts
export class DocumentTemplateFactory {
  static create(type: DocumentType): DocumentTemplate {
    switch (type) {
      case "justificante":    return new JustificanteTemplate();
      case "constancia":      return new ConstanciaTemplate();
      case "permiso_escolar": return new PermisoEscolarTemplate();
    }
  }
}

const pdf = await DocumentTemplateFactory.create(body.document_type).render(body); // polimórfico
```

Más ejemplos de polimorfismo en el proyecto:

```ts
// Strategy: NotificationService acepta cualquier canal que implemente NotificationChannel
class NotificationService {
  constructor(private channel: NotificationChannel) {}
  notify(to: string, subject: string, message: string) { return this.channel.send(to, subject, message); }
}

// Observer: cada observador reacciona distinto al mismo evento
class SurveyService {
  async notifyAll(survey: SessionSurvey, patient: Patient) {
    await Promise.all(this.observers.map((o) => o.onSurveySubmitted(survey, patient)));
  }
}
```

<details>
<summary><b>Patrones de diseño aplicados (clic para ver)</b></summary>

| Patrón | Dónde | Para qué |
|---|---|---|
| **Singleton** | `src/lib/supabase/*` | Una sola instancia de cada cliente de base de datos. |
| **Repository** | `src/lib/repositories/*` | Separar el acceso a datos del resto de la app. |
| **Factory Method** | `src/lib/pdf/DocumentTemplateFactory.ts` | Elegir la plantilla de PDF según el tipo de documento. |
| **Template Method** | `DocumentTemplate.render()` | Algoritmo fijo con pasos que redefinen las subclases. |
| **Strategy** | `src/lib/patterns/NotificationStrategy.ts` | Cambiar de canal (correo, WhatsApp) sin tocar el servicio. |
| **Observer** | `src/lib/patterns/SurveyObserver.ts` | Reaccionar al envío de una encuesta (alerta de riesgo). |

Detalle de cada uno: [`docs/patrones-de-diseno.md`](docs/patrones-de-diseno.md) · Diagrama: [`diagrams/patterns-diagram.puml`](diagrams/patterns-diagram.puml) · Refactorización: [`docs/refactorizacion.md`](docs/refactorizacion.md)

</details>

---

## 7. Conexión a la base de datos: CRUD / ABCD

La conexión usa el cliente oficial de Supabase (`@supabase/ssr` y `@supabase/supabase-js`). Los repositorios reciben el cliente por **inyección de dependencias** y ejecutan las consultas contra PostgreSQL.

| Operación | ABCD | Método del repositorio | Endpoint REST | SQL |
|---|---|---|---|---|
| **C**reate | **A**lta | `create(data)` | `POST /api/patients` · `POST /api/appointments` | `INSERT` |
| **R**ead | **C**onsulta | `findAll()` · `findById(id)` | `GET /api/patients` · `GET /api/patients/[id]` · `GET /api/appointments/[id]` | `SELECT` |
| **U**pdate | **C**ambio | `update(id, data)` · `updateStatus(id, s)` | `PATCH /api/patients/[id]` · `PATCH /api/appointments/[id]` | `UPDATE` |
| **D**elete | **B**aja | `delete(id)` | `DELETE /api/patients/[id]` · `DELETE /api/appointments/[id]` | `DELETE` |

La baja de un paciente borra en cascada sus citas, notas, encuestas y documentos (`ON DELETE CASCADE`). En la interfaz hay un botón **“Eliminar paciente”** con confirmación en la ficha del paciente.

```ts
// src/lib/repositories/PatientRepository.ts
async create(data): Promise<Patient> {
  const { data: created, error } = await this.db.from("patients").insert(data).select().single();
  if (error) throw error;
  return created as Patient;
}

async delete(id: string): Promise<void> {
  const { error } = await this.db.from("patients").delete().eq("id", id);
  if (error) throw error;
}
```

<details>
<summary><b>Otros endpoints del sistema</b></summary>

| Método y ruta | Función |
|---|---|
| `POST /api/appointments/[id]/complete` | Finaliza la cita y envía la encuesta por correo. |
| `POST /api/confirm/[token]` | Confirmación pública de la cita (sin sesión). |
| `POST /api/survey/[appointmentId]` | Guarda la encuesta y dispara a los *observers*. |
| `POST /api/session-notes` | Alta de nota de sesión. |
| `POST /api/finance` | Alta de ingreso o gasto. |
| `POST /api/pdf/justificante` | Genera el PDF (justificante, constancia o permiso) y lo registra en `issued_documents`. |
| `GET /api/cron/reminders` | Envía los recordatorios del día (lo llama Vercel Cron). |

Todas las rutas del panel exigen sesión; las públicas (confirmación, encuesta, cron) usan el cliente *Service Role* en el servidor y validan token o secreto.

</details>

---

## 8. Estructura de la base de datos

- Motor: **PostgreSQL** (Supabase).
- Script de creación: [`db/schema.sql`](db/schema.sql) · Datos de ejemplo: [`db/seed.sql`](db/seed.sql).

| Tabla | Propósito | Claves foráneas |
|---|---|---|
| `profiles` | Perfil de la psicóloga (extiende `auth.users`) | `id` → `auth.users` |
| `patients` | Expediente del paciente | `doctor_id` |
| `appointments` | Citas | `doctor_id`, `patient_id` |
| `session_notes` | Notas clínicas por sesión | `patient_id`, `appointment_id`, `doctor_id` |
| `session_surveys` | Encuesta post‑sesión y factor de riesgo | `appointment_id`, `patient_id`, `doctor_id` |
| `finance_entries` | Ingresos y gastos | `doctor_id`, `appointment_id` |
| `issued_documents` | Registro de PDFs emitidos | `doctor_id`, `patient_id` |
| `reminder_logs` | Bitácora de recordatorios enviados | `appointment_id` |

**Restricciones destacadas:** `CHECK` de estatus en pacientes/citas, `CHECK` de horario de atención (08:00–20:00 hora de CDMX) en `appointments`, `discharge_readiness` entre 1 y 10, `amount >= 0` en finanzas, `confirm_token` único e índices en llaves foráneas y fechas.

**Seguridad:** *Row Level Security* activo en todas las tablas; cada psicóloga solo ve y modifica sus propios registros (`auth.uid() = doctor_id`).

---

## 9. Capturas de la corrida

### Documento PDF generado por el sistema

<div align="center">

<img src="docs/screenshots/pdf-justificante.png" alt="Justificante de atención psicológica generado en PDF" width="420"/>

*Justificante generado por `JustificanteTemplate` (subclase de `DocumentTemplate`).*

</div>

### La aplicación en ejecución

| Inicio de sesión | Panel principal |
|:---:|:---:|
| ![Login](docs/screenshots/01-login.png) | ![Inicio](docs/screenshots/02-inicio.png) |
| **Agenda semanal** | **Agenda mensual** |
| ![Agenda semanal](docs/screenshots/03-agenda-semana.png) | ![Agenda mensual](docs/screenshots/04-agenda-mes.png) |
| **Detalle de una cita** | **Agendar cita** |
| ![Detalle de cita](docs/screenshots/05-detalle-cita.png) | ![Nueva cita](docs/screenshots/06-nueva-cita.png) |
| **Pacientes** | **Encuesta post-sesión** |
| ![Pacientes](docs/screenshots/07-pacientes.png) | ![Encuesta](docs/screenshots/09-encuesta.png) |

<div align="center">

**Confirmación de cita desde el celular del paciente**

<img src="docs/screenshots/08-confirmacion-paciente.png" alt="Confirmación de cita desde el celular" width="300"/>

</div>

Para verificar la corrida de punta a punta: **iniciar sesión → dar de alta un paciente → agendar una cita → finalizarla → responder la encuesta → generar un PDF → ver estadísticas**. Cada paso se refleja en las tablas de Supabase.

---

## 10. Instalación y ejecución

### Requisitos

- Node.js 18 o superior y Git
- Cuenta gratuita en [Supabase](https://supabase.com) y en [Resend](https://resend.com) (correos)
- Cuenta en [Vercel](https://vercel.com) (solo para publicar)

### Paso a paso (local)

```bash
# 1. Clonar el repositorio
git clone https://github.com/TU_USUARIO/consultorio-marina.git
cd consultorio-marina

# 2. Instalar dependencias
npm install

# 3. Variables de entorno
cp .env.example .env.local        # en Windows: copy .env.example .env.local
# Edita .env.local con tus llaves (ver tabla de abajo)

# 4. Crear la base de datos:
# Supabase → SQL Editor → pegar y ejecutar TODO db/schema.sql
# (opcional) ejecutar db/seed.sql cambiando <TU_USER_ID> por tu UUID

# 5. Crear el usuario de acceso:
# Supabase → Authentication → Users → Add user

# 6. Iniciar en desarrollo
npm run dev
# Abrir http://localhost:3000
```

### Variables de entorno

| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto (Settings → API) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Llave pública *anon* |
| `SUPABASE_SERVICE_ROLE_KEY` | Llave de servicio — **secreta, solo servidor** |
| `RESEND_API_KEY` | Llave de Resend para enviar correos |
| `REMINDER_FROM_EMAIL` | Remitente de los correos |
| `NEXT_PUBLIC_APP_URL` | URL pública de la app (arma los enlaces de confirmación) |
| `CRON_SECRET` | Secreto que protege `/api/cron/reminders` |
| `DOCTOR_ALERT_EMAIL` | Correo que recibe las alertas de factor de riesgo |

> Nunca subas `.env.local` a GitHub (ya está en `.gitignore`).

### Despliegue en Vercel

1. Sube el repositorio a GitHub.
2. En Vercel: **Add New → Project** y selecciona el repositorio (detecta Next.js solo).
3. Agrega las mismas variables de entorno y despliega.
4. Pon la URL resultante en `NEXT_PUBLIC_APP_URL` y haz *Redeploy*.
5. El *cron* de recordatorios ya viene declarado en [`vercel.json`](vercel.json) (diario, 14:00 UTC).

Guía detallada con todos los pasos (incluida la configuración de redirecciones para recuperar contraseña): [`docs/instrucciones_ejecucion.txt`](docs/instrucciones_ejecucion.txt)

---

## 11. Estructura del repositorio

```text
consultorio-marina/
├── db/
│   ├── schema.sql                  # Estructura completa de la BD
│   └── seed.sql                    # Datos de ejemplo
├── diagrams/
│   ├── class-diagram.puml          # Diagrama de clases
│   ├── database-diagram.puml       # Diagrama entidad-relación
│   └── patterns-diagram.puml       # Patrones de diseño
├── docs/
│   ├── screenshots/                # Capturas para este README
│   ├── instrucciones_ejecucion.txt
│   ├── patrones-de-diseno.md
│   └── refactorizacion.md
├── src/
│   ├── app/
│   │   ├── api/                    # API Routes: CRUD, PDF, cron, confirmación
│   │   ├── dashboard/              # Panel autenticado
│   │   ├── confirmar/[token]/      # Confirmación pública de cita
│   │   └── encuesta/[appointmentId]/
│   ├── components/                 # UI reutilizable
│   ├── lib/
│   │   ├── supabase/               # Singleton de conexión
│   │   ├── repositories/           # Repository (acceso a datos)
│   │   ├── patterns/               # Strategy + Observer
│   │   ├── pdf/                    # Herencia + Factory Method
│   │   ├── services/               # StatisticsService
│   │   └── utils/
│   ├── types/                      # Modelo de dominio
│   └── middleware.ts               # Protección de rutas
├── .env.example
├── package.json
└── vercel.json                     # Cron de recordatorios
```

---

## 12. Cumplimiento de la entrega

| # | Requisito | Dónde está | Estado |
|---|---|---|:---:|
| 1 | Diagrama de clases del proyecto | [§4](#4-diagrama-de-clases) · [`diagrams/class-diagram.puml`](diagrams/class-diagram.puml) | Cumple |
| 2 | Diagrama de base de datos: relación entre tablas | [§5](#5-diagrama-de-base-de-datos-relación-entre-tablas) · [`diagrams/database-diagram.puml`](diagrams/database-diagram.puml) | Cumple |
| 3 | 4 pilares de la POO | [§6](#6-los-4-pilares-de-la-poo) | Cumple |
| 4 | Conexión a base de datos: CRUD / ABCD | [§7](#7-conexión-a-la-base-de-datos-crud--abcd) · `src/lib/repositories/` · `src/app/api/` | Cumple |
| 5 | Entrega de código | Este repositorio (`src/`) | Cumple |
| 6 | Entrega de la estructura de la DB | [§8](#8-estructura-de-la-base-de-datos) · [`db/schema.sql`](db/schema.sql) | Cumple |
| 7 | README: objetivo, diagramas, capturas e instalación | Este documento ([§1](#1-objetivo-del-proyecto), [§4–5](#4-diagrama-de-clases), [§9](#9-capturas-de-la-corrida), [§10](#10-instalación-y-ejecución)) | Cumple |

---

<div align="center">

**Consultorio Marina Velázquez Tristán** · Proyecto de Programación Orientada a Objetos

</div>
