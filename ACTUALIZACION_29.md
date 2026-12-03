# Actualización 29 — Contacto y ubicación

Base: actualización 28, sin cambios de base de datos.

- Se incorpora la escena SVG del HTML proporcionado (El Alto, teleféricos, avión de papel y sobre), con el título grande «Contacto y ubicación», colores institucionales y transición inferior degradada.
- La escena está en `apps/web/public/experiencias/contacto.html` y recibe el progreso del scroll principal a través de `ScrollExperience`. No tiene scroll interno. En pantallas pequeñas se adapta el encuadre. Se respeta la preferencia de movimiento reducido.
- Las tarjetas y el formulario se implementan fuera del iframe en Next.js. Se mantiene Plaza 16 de Febrero s/n, el teléfono y WhatsApp +591 74075453, el correo y Facebook existentes. No se usa el número 72576322 del HTML. Se conserva el iframe de Google Maps de la versión anterior, no el mapa ilustrativo.
- El formulario permite preparar y copiar el mensaje, abrir WhatsApp o la aplicación de correo. No guarda ni envía mensajes automáticamente ni requiere Supabase.
- Se centralizan email y Facebook en `school.ts` y se reutilizan en `ContactLinks`; los enlaces del pie de página siguen siendo los mismos.

Validación: transpila sin errores de sintaxis los cinco archivos TypeScript modificados; script SVG válido; pruebas en Chromium con iframe sandbox y progreso .035, .3, .65, .98 en 1440×800 y 390×740, sin errores JavaScript ni scroll interno. La compilación Next.js completa y las pruebas de envío real quedan pendientes. No se han enviado mensajes ni modificado datos.

Para usar: conserva `.env.local` y `.git`, reemplaza los archivos actualizados y ejecuta `npm run dev` desde la raíz. No hay migración SQL nueva.
