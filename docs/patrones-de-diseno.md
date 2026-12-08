# Patrones de diseño

El proyecto usa la arquitectura **MVC** y once patrones del catálogo GoF y de arquitectura: cuatro creacionales, tres estructurales y cuatro de comportamiento. En cada uno se indica el archivo donde se aplica, el problema que resuelve en el consultorio y cómo se usa.

| Categoría | Patrón | Archivo |
|---|---|---|
| Arquitectura | MVC | `src/types`, `src/lib/repositories` · `src/app/**/page.tsx`, `src/components` · `src/app/api/**/route.ts` |
| Arquitectura | Repository | `src/lib/repositories/*.ts` |
| Creacional | Singleton | `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts` |
| Creacional | Factory Method | `src/lib/pdf/DocumentTemplateFactory.ts` |
| Creacional | Factory | `src/lib/notifications/ChannelFactory.ts` |
| Creacional | Builder | `src/lib/notifications/AppointmentMessageBuilder.ts` |
| Estructural | Adapter | `src/lib/notifications/providers/MetaCloudAdapter.ts`, `TwilioAdapter.ts` |
| Estructural | Decorator | `src/lib/notifications/LoggedChannel.ts` |
| Estructural | Facade | `src/lib/appointments/AppointmentService.ts` |
| Comportamiento | Strategy | `src/lib/notifications/NotificationService.ts`, `EmailChannel.ts`, `WhatsAppChannel.ts` |
| Comportamiento | State | `src/lib/appointments/AppointmentState.ts` |
| Comportamiento | Observer | `src/lib/surveys/SurveyObserver.ts` |
| Comportamiento | Command | `src/lib/notifications/ReplyCommands.ts` |
| Comportamiento | Template Method | `DocumentTemplate.render()` en `src/lib/pdf/DocumentTemplateFactory.ts` |

---

## Arquitectura MVC

![MVC](diagramas/01-mvc.png)

Next.js (App Router) no impone MVC, así que el proyecto lo separa por carpetas:

- **Modelo**: los tipos del dominio (`src/types/index.ts`), los repositorios que leen y escriben en PostgreSQL (`src/lib/repositories`) y el esquema con sus reglas (`db/schema.sql`: llaves foráneas, `CHECK`, `EXCLUDE` contra empalmes y Row Level Security).
- **Vista**: las páginas (`src/app/**/page.tsx`) y los componentes (`src/components`). Solo muestran datos y llaman a la API; no contienen reglas de negocio.
- **Controlador**: las rutas `src/app/api/**/route.ts`. Validan la sesión y la entrada, llaman al Facade `AppointmentService` y traducen el resultado a HTTP (`src/lib/http.ts` convierte `AgendaError` en 400/404/409).

Ejemplo de controlador (`src/app/api/appointments/[id]/complete/route.ts`):

```ts
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  try {
    const result = await new AppointmentService(session.supabase).complete(params.id);
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
```

## Repository

**Problema.** Las páginas y las rutas necesitan citas, pacientes y bloqueos, pero no deben depender de cómo se consulta Supabase.

**Aplicación.** `IAppointmentRepository`, `IPatientRepository` e `IScheduleBlockRepository` definen las operaciones; las clases `Supabase*Repository` las implementan. El Facade recibe las interfaces, por eso las pruebas usan repositorios en memoria (`tests/helpers.ts`) sin tocar la base de datos.

---

## Creacionales

![Patrones creacionales](diagramas/02-creacionales.png)

### Singleton

**Archivo.** `src/lib/supabase/server.ts` (`getSupabaseAdminClient`) y `src/lib/supabase/client.ts` (`getSupabaseBrowserClient`).

**Problema.** El cliente con la llave de servicio y el cliente del navegador deben crearse una sola vez; crear uno por petición desperdicia conexiones y dispersa la configuración.

**Aplicación.** La instancia vive en una variable privada del módulo y la función la crea solo la primera vez.

```ts
let adminClient: ReturnType<typeof createClient<any>> | null = null;

export function getSupabaseAdminClient() {
  if (!adminClient) {
    adminClient = createClient<any>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
  }
  return adminClient;
}
```

### Factory Method

**Archivo.** `src/lib/pdf/DocumentTemplateFactory.ts`, usado por `src/app/api/pdf/justificante/route.ts`.

**Problema.** Hay tres documentos (justificante, constancia y permiso escolar) con el mismo membrete y firma pero distinto texto. La API no debe conocer cada clase.

**Aplicación.** `DocumentTemplateFactory.create(tipo)` devuelve la subclase correcta de `DocumentTemplate`; la ruta solo llama `render()`.

### Factory

**Archivo.** `src/lib/notifications/ChannelFactory.ts`.

**Problema.** El canal de WhatsApp depende de variables de entorno: Meta, Twilio o ninguno. Además, cada canal debe salir envuelto en la bitácora.

**Aplicación.** `ChannelFactory.whatsAppProvider(env)` elige el adaptador y `ChannelFactory.createService(db)` arma el `NotificationService` con correo y WhatsApp ya decorados con `LoggedChannel`. Ninguna ruta crea canales a mano.

### Builder

**Archivo.** `src/lib/notifications/AppointmentMessageBuilder.ts`.

**Problema.** Un mismo aviso (recordatorio, encuesta, confirmación, cancelación) se manda como correo HTML, como texto de WhatsApp y como plantilla aprobada de Meta con parámetros. Armar las tres versiones en cada ruta duplicaba texto y fechas.

**Aplicación.** El Builder se configura paso a paso y produce un `MessageContent` con todas las versiones, con fecha y hora en zona de Ciudad de México y el nombre escapado.

```ts
const message = new AppointmentMessageBuilder()
  .forPatient(appt.patients)
  .aboutAppointment(appt)
  .asReminder();

await notifications.notify(message.recipient(), message.build());
```

---

## Estructurales

![Patrones estructurales](diagramas/03-estructurales.png)

### Adapter

**Archivos.** `src/lib/notifications/providers/WhatsAppProvider.ts` (interfaz objetivo), `MetaCloudAdapter.ts` y `TwilioAdapter.ts`.

**Problema.** Meta y Twilio envían WhatsApp con APIs incompatibles: Meta usa JSON y Bearer con `template.components`; Twilio usa formulario, Basic Auth, prefijo `whatsapp:+` y `ContentVariables`.

**Aplicación.** Ambos adaptadores exponen `sendText()` y `sendTemplate()`. `WhatsAppChannel` trabaja con la interfaz y cambiar de proveedor es cambiar `WHATSAPP_PROVIDER`.

### Decorator

**Archivo.** `src/lib/notifications/LoggedChannel.ts`.

**Problema.** Cada envío debe quedar en `reminder_logs` (enviado o fallido, canal y detalle) sin repetir ese código en el canal de correo, en el de WhatsApp ni en el cron.

**Aplicación.** `LoggedChannel` implementa `NotificationChannel`, envuelve a otro canal, delega `send()` y registra el resultado. También convierte una excepción del proveedor en un resultado `ok: false`, así que un error de red no tumba el cron.

### Facade

**Archivo.** `src/lib/appointments/AppointmentService.ts`.

**Problema.** Finalizar una cita implica validar la transición, cambiar el estatus, registrar el ingreso una sola vez, armar el mensaje de encuesta y enviarlo por los canales disponibles. Confirmar desde WhatsApp implica identificar al paciente por teléfono, encontrar su próxima cita, interpretar la respuesta y contestar.

**Aplicación.** El Facade expone operaciones de alto nivel (`schedule`, `reschedule`, `changeStatus`, `complete`, `sendReminder`, `manualWhatsAppLink`, `sendPendingReminders`, `confirmByToken`, `cancelByToken`, `handleWhatsAppReply`) y coordina repositorios, State, Builder y notificaciones. Los controladores quedan de 10 a 20 líneas.

---

## Comportamiento

![Patrones de comportamiento](diagramas/04-comportamiento.png)

### Strategy

**Archivos.** `src/lib/notifications/types.ts` (`NotificationChannel`), `EmailChannel.ts`, `WhatsAppChannel.ts`, `NotificationService.ts`.

**Problema.** Algunos pacientes tienen correo, otros solo WhatsApp y otros no autorizaron WhatsApp.

**Aplicación.** Cada canal es una estrategia con `canReach()` y `send()`. `NotificationService.notify()` usa todas las que pueden llegar al paciente y `notifyVia()` usa una en particular (los botones *Correo* y *WhatsApp automático* de la agenda).

### State

**Archivo.** `src/lib/appointments/AppointmentState.ts`. Lo usan el Facade (validación en servidor) y `src/components/calendar/AppointmentEvent.tsx` (qué botones mostrar).

![Estados de una cita](diagramas/05-estados-cita.png)

**Problema.** Antes se podía confirmar una cita cancelada desde el enlace, finalizar una que aún no empezaba o completar dos veces la misma.

**Aplicación.** Cada estatus es una clase (`AgendadaState`, `ConfirmadaState`, `CompletadaState`, `NoAsistioState`, `CanceladaState`) que declara sus transiciones. La clase base agrega las reglas de tiempo: solo se completa o se marca inasistencia si la cita ya empezó, y solo se confirma o reactiva si es futura. `CanceladaState.blocksSchedule` es `false`, por eso su horario vuelve a quedar libre.

```ts
stateFor(appt.status).transitionTo("completada", { startsAt: new Date(appt.scheduled_at), now: new Date() });
```

### Observer

**Archivo.** `src/lib/surveys/SurveyObserver.ts`, usado por `src/app/api/survey/[appointmentId]/route.ts`.

**Problema.** Cuando el paciente envía la encuesta pueden pasar varias cosas independientes y se agregarán más con el tiempo.

**Aplicación.** `SurveyService` es el sujeto; los observadores se suscriben:

- `RiskAlertObserver`: si la encuesta señala riesgo, avisa por correo a la psicóloga con el contacto de emergencia. La alerta también queda pendiente en el panel hasta marcarla como atendida.
- `DischargeReadinessObserver`: si en las tres últimas encuestas el paciente se calificó con 8 o más para concluir, sugiere a la psicóloga hablar del cierre del proceso.

`notifyAll` usa `Promise.allSettled`, así que si un observador falla los demás se ejecutan igual.

### Command

**Archivo.** `src/lib/notifications/ReplyCommands.ts`, usado por `AppointmentService.handleWhatsAppReply`.

**Problema.** Las respuestas por WhatsApp llegan como texto libre ("Sí", "no puedo", "1") o como botones con un token, y cada una dispara una acción distinta.

**Aplicación.** `parseReply()` interpreta el mensaje y `commandFor()` devuelve `ConfirmCommand`, `CancelCommand` o `UnknownCommand`. El Facade ejecuta el comando con un contexto que sabe confirmar o cancelar esa cita, y el resultado decide qué respuesta se envía.

![Flujo de confirmación por WhatsApp](diagramas/06-whatsapp.png)

### Template Method

**Archivo.** `src/lib/pdf/DocumentTemplateFactory.ts`.

**Aplicación.** `DocumentTemplate.render()` fija el algoritmo del PDF (membrete, título, cuerpo, firma y pie) y llama al paso abstracto `buildBody()`, que cada subclase redefine.

---

## Los cuatro pilares de la POO

| Pilar | Dónde |
|---|---|
| Abstracción | Interfaces `IAppointmentRepository`, `NotificationChannel`, `WhatsAppProvider`, `SurveyObserver`, `ReplyCommand`; clases abstractas `DocumentTemplate` y `AppointmentState` |
| Encapsulamiento | Atributos `private readonly` en repositorios, adaptadores y Facade; clientes Singleton en variables de módulo no exportadas |
| Herencia | `JustificanteTemplate`, `ConstanciaTemplate` y `PermisoEscolarTemplate` extienden `DocumentTemplate`; los cinco estados extienden `AppointmentState` |
| Polimorfismo | `render()`, `send()`, `sendTemplate()`, `execute()`, `onSurveySubmitted()` y `canTransitionTo()` se comportan distinto según la clase concreta |
