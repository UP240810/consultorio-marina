# Instalación y puesta en marcha

## 1. Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Node.js | 18.18 o superior (recomendado 20 LTS) | Ejecutar Next.js |
| npm | 9 o superior (incluido con Node) | Instalar dependencias |
| Git | cualquiera | Clonar el repositorio |
| Cuenta de Supabase | plan gratuito | Base de datos PostgreSQL y autenticación |
| Cuenta de Resend | plan gratuito | Correos de recordatorio y alertas (opcional) |
| Cuenta de Vercel | plan gratuito | Publicar la app y ejecutar el recordatorio diario |
| WhatsApp Business Platform (Meta) o Twilio | opcional | Recordatorios y confirmación automática por WhatsApp |

Navegadores probados: Chrome, Edge, Safari y Firefox recientes. La página de confirmación está pensada para celular.

## 2. Ejecutar en local

```bash
git clone https://github.com/TU_USUARIO/consultorio-marina.git
cd consultorio-marina
npm install
cp .env.example .env.local
```

1. En Supabase crea un proyecto. En **SQL Editor** pega y ejecuta todo `db/schema.sql`.
2. En **Authentication › Users › Add user** crea el usuario de la psicóloga (marca *Auto Confirm User*).
3. Opcional: copia el UUID del usuario, reemplaza `<TU_USER_ID>` en `db/seed.sql` y ejecútalo para tener pacientes, citas, encuestas y movimientos de ejemplo.
4. En **Authentication › URL Configuration** agrega `http://localhost:3000/restablecer-password` y la misma ruta con tu dominio de Vercel.
5. Llena `.env.local` (tabla de la sección 4). Para probar en local bastan las tres variables de Supabase.
6. Ejecuta:

```bash
npm run dev        # http://localhost:3000
npm test           # 34 pruebas automáticas (dominio, agenda y WhatsApp)
npm run typecheck  # revisión de tipos
```

### Si tu base de datos ya existía

Ejecuta en orden `db/migrations/001_correcciones_agenda.sql` y `db/migrations/002_whatsapp_bloqueos_alertas.sql`. Ambas se pueden ejecutar más de una vez.

Las versiones anteriores guardaban la hora sin zona horaria, por lo que las citas ya registradas quedaron 6 horas antes. Revísalas y, si corresponde, corrígelas:

```sql
select id, scheduled_at at time zone 'America/Mexico_City' as hora_local
from appointments where created_at < '2026-12-08';

update appointments set scheduled_at = scheduled_at + interval '6 hours'
where created_at < '2026-12-08';
```

## 3. Publicar en Vercel

1. Sube el repositorio a GitHub e impórtalo en Vercel (*Add New › Project*).
2. Agrega las variables de entorno y despliega.
3. Pon la URL final en `NEXT_PUBLIC_APP_URL` y vuelve a desplegar.
4. El recordatorio diario ya está declarado en `vercel.json`: se ejecuta a las 14:00 UTC (8:00 a. m. en Ciudad de México) y envía los recordatorios de las citas de hoy y mañana que sigan sin confirmar. Vercel manda el encabezado `Authorization: Bearer CRON_SECRET`.

## 4. Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | sí | URL del proyecto de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sí | Llave pública |
| `SUPABASE_SERVICE_ROLE_KEY` | sí | Llave de servicio, solo servidor |
| `NEXT_PUBLIC_APP_URL` | sí | URL pública; arma los enlaces de confirmación y encuesta |
| `CRON_SECRET` | sí en producción | Protege `/api/cron/reminders` |
| `REMINDER_DAYS_AHEAD` | no | Días de anticipación del recordatorio (1 por defecto) |
| `RESEND_API_KEY`, `REMINDER_FROM_EMAIL` | no | Envío de correos |
| `DOCTOR_ALERT_EMAIL` | recomendada | Recibe alertas de riesgo, cancelaciones y sugerencias de alta |
| `WHATSAPP_PROVIDER` | no | `meta`, `twilio` o vacío (solo envío manual) |
| `WHATSAPP_MX_PREFIX` | no | `52` (por defecto). Usa `521` solo si tu proveedor lo exige |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | con Meta | Credenciales de la Cloud API |
| `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | con Meta | Validan el webhook |
| `WHATSAPP_TEMPLATE_RECORDATORIO`, `WHATSAPP_TEMPLATE_ENCUESTA`, `WHATSAPP_TEMPLATE_LANG` | con Meta | Nombres e idioma de las plantillas aprobadas |
| `WHATSAPP_TEMPLATE_BUTTONS` | no | `1` si la plantilla de recordatorio tiene botones *Confirmar* y *Cancelar* |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` | con Twilio | Credenciales |
| `TWILIO_CONTENT_SID_RECORDATORIO`, `TWILIO_CONTENT_SID_ENCUESTA` | con Twilio | Plantillas aprobadas (Content API) |
| `TWILIO_WEBHOOK_URL` | no | URL exacta del webhook si Vercel la reescribe |

## 5. WhatsApp

La app funciona en tres niveles. Se puede empezar por el primero y subir cuando haga falta.

### Nivel 1: envío manual (sin configurar nada)

En la tarjeta de cualquier cita futura, el botón **WhatsApp** abre `wa.me` con el número del paciente y el mensaje ya escrito, que incluye su enlace de confirmación. La psicóloga solo pulsa *Enviar* desde su propio WhatsApp. El paciente confirma o cancela desde el enlace, y la agenda se actualiza sola.

### Nivel 2: envío automático con Meta Cloud API

1. En [developers.facebook.com](https://developers.facebook.com) crea una app de tipo *Business* y agrega el producto **WhatsApp**.
2. Copia el *Phone number ID* y genera un token permanente (usuario del sistema) → `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`.
3. Crea dos plantillas de categoría **Utilidad** en español (`es_MX`):

   `recordatorio_cita`
   > Hola {{1}}, te recordamos tu cita con la Psic. Marina Velázquez el {{2}} a las {{3}}. Confirma o cancela aquí: {{4}}. También puedes responder SI para confirmar o NO para cancelar.

   Opcional: agrega dos botones de respuesta rápida, *Confirmar* y *Cancelar*, y define `WHATSAPP_TEMPLATE_BUTTONS=1`.

   `encuesta_sesion`
   > Hola {{1}}, gracias por tu sesión de hoy. ¿Nos ayudas con una encuesta breve? {{2}}

4. En **WhatsApp › Configuración › Webhook** usa:
   - URL: `https://TU_DOMINIO/api/whatsapp/webhook`
   - Token de verificación: el mismo valor que `WHATSAPP_VERIFY_TOKEN`
   - Suscríbete al campo `messages`.
5. Copia el *App secret* (Configuración › Básica) a `WHATSAPP_APP_SECRET`. Sin él, el webhook rechaza todo con 401.
6. Define `WHATSAPP_PROVIDER=meta` y vuelve a desplegar.

Mientras el número esté en modo de prueba, Meta solo entrega mensajes a los teléfonos agregados como destinatarios de prueba (error 131030).

### Nivel 2 (alternativa): Twilio

1. Activa el *WhatsApp Sandbox* o un remitente aprobado y copia SID, token y número → `TWILIO_*`.
2. Crea las plantillas en *Content Template Builder* con las mismas variables y copia sus `HX…` a `TWILIO_CONTENT_SID_*`.
3. En el remitente, configura *When a message comes in* → `https://TU_DOMINIO/api/whatsapp/twilio` (POST).
4. Define `WHATSAPP_PROVIDER=twilio`.

### Nivel 3: confirmación respondiendo al mensaje

Con Meta o Twilio configurados, cuando el paciente responde:

| Respuesta | Resultado |
|---|---|
| `SI`, `Sí`, `1`, `confirmo`, `ok`, botón *Confirmar* | La cita pasa a **confirmada** y recibe "Tu cita quedó confirmada" |
| `NO`, `2`, `cancelar`, `no puedo`, botón *Cancelar* | La cita se **cancela**, el horario se libera y la psicóloga recibe un correo |
| Cualquier otro texto | Recibe instrucciones; la cita no cambia |
| Número sin citas próximas | Recibe un aviso para comunicarse al consultorio |

El número se reconoce aunque esté guardado como `449-123-4567`, `449 123 4567` o `+52 1 449…`, porque se comparan los últimos 10 dígitos (`patients.phone_digits`). Si el paciente tiene varias citas, se toma la más próxima en los siguientes 7 días; con botones se usa el token exacto de la cita.

Cada envío y cada respuesta quedan en `reminder_logs` con su canal y estado.

### Probar el webhook sin WhatsApp

```bash
SECRET=tu_app_secret
BODY='{"entry":[{"changes":[{"value":{"messages":[{"id":"1","from":"5214491234567","type":"text","text":{"body":"SI"}}]}}]}]}'
SIG="sha256=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$SECRET" | cut -d' ' -f2)"
curl -X POST https://TU_DOMINIO/api/whatsapp/webhook \
  -H "Content-Type: application/json" -H "X-Hub-Signature-256: $SIG" -d "$BODY"
```

La cita agendada más próxima del paciente con ese teléfono queda confirmada.

## 6. Solución de problemas

| Síntoma | Causa probable |
|---|---|
| "El correo o la contraseña no coinciden" | Usuario no creado o sin confirmar en Supabase |
| Las horas salen corridas 6 h | Citas creadas con la versión anterior; ver la sección 2 |
| El cron responde 401 | `CRON_SECRET` vacío o distinto en Vercel |
| El botón *WhatsApp automático* no aparece | `WHATSAPP_PROVIDER` vacío o faltan credenciales |
| Meta responde 131030 | El número de prueba no tiene registrado al destinatario |
| Meta responde 132001 | El nombre o idioma de la plantilla no coincide con la aprobada |
| El webhook responde 401 | `WHATSAPP_APP_SECRET` o `TWILIO_AUTH_TOKEN` incorrectos |
