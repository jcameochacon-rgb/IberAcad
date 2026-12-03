# Actualización 30 · Portada, títulos y login animado

Base: actualización 29. No requiere cambios de Supabase ni de variables de entorno.

- Nuestra Institución, Inscripciones, Vida escolar, Trayectoria y Contacto y ubicación comparten la tipografía, escala, contraste y cápsula del título (42 px en escritorio ancho, adaptación móvil). Se elimina el título duplicado en los encabezados públicos de React.
- La primera experiencia de Inicio se reemplaza por la animación suministrada en `inicio-iberdrola.html`, con cinco escenas, avance por scroll exterior, transición al contenido claro y sin navbar, footer, tarjetas o botones internos del HTML. Se conserva `ScrollCampus` (libro tridimensional) y el resto de Inicio.
- El fondo del login utiliza la escena de El Alto suministrada, con reproducción automática cíclica de 48 segundos y transición al reinicio. No depende del scroll, no contiene textos ni controles del HTML original. Respeta la preferencia de movimiento reducido y permite pausar/reanudar; se detiene cuando no está visible. Se mantienen formulario, CAPTCHA, inicio de sesión, recuperación y lógica de seguridad existentes.
- El login usa un contenedor flex con altura mínima de 100svh, navbar incluida y footer en el flujo inmediatamente posterior. Si los mensajes de validación, el CAPTCHA o una pantalla pequeña requieren espacio, el contenedor crece en lugar de cortar controles. Las pantallas de recuperación y cambio de clave no utilizan el nuevo fondo.

## Verificación
- Sintaxis TSX y JavaScript revisada.
- Chromium con escenas HTML aisladas en iframe sandbox: títulos a 1440×820, 390×760 y 320×568; progreso de seis posiciones de la escena inicial; reproducción, pausa y movimiento reducido del fondo de login.
- Prueba aislada de maquetación con CSS del proyecto y equivalentes de utilidades Tailwind: footer en y=alto de pantalla para 1920×1080, 1440×900, 1366×768, 1280×720 y 390×844; crecimiento natural en pantallas menores. Es una maqueta de prueba, no una ejecución completa de Next.js ni de Turnstile.
- Pendiente compilación completa de Next.js y prueba del login real con CAPTCHA y credenciales: no están instaladas las dependencias del proyecto en el entorno de edición.

## Instalación
Conserva `.env.local` y tu repositorio `.git`. Desde la raíz del proyecto, ejecuta `npm ci` si faltan dependencias y `npm run dev`. Revisa `/`, `/institucion`, `/inscripciones`, `/vida-escolar`, `/trayectoria`, `/contacto` y `/login`.
