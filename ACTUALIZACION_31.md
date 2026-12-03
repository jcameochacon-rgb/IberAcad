# Actualización 31 · Inscripciones

Base: actualización 30. Cambios limitados a la ruta pública de Inscripciones y al soporte de su escena en el componente compartido.

- Nueva escena SVG animada por el desplazamiento de la página, con cuatro capítulos: fechas y cupos, documentos, matrícula y cuenta familiar. No usa vídeo, dependencias nuevas ni servicios externos.
- Título consistente con Trayectoria, tarjeta descriptiva, indicadores de capítulo y barra de avance; posibilidad de saltar la animación con Continuar explorando.
- Adaptación a móvil y preferencia de movimiento reducido. La información completa sigue disponible en el contenido normal de la página.
- Se retira la ilustración anterior de tarjetas superpuestas y se conservan los requisitos orientativos, pasos, fotografía y enlaces de contacto/login. El calendario dibujado es ilustrativo, no indica fechas oficiales ni cupos.
- Sin modificaciones de base de datos, autenticación ni módulos académicos.

Verificación: prueba aislada del HTML en Chromium en cuatro tamaños (1440×816, 390×760, 360×560, 1024×550), seis posiciones de progreso (incluye desplazamiento inverso), preferencia de movimiento reducido y comprobación de sintaxis de los dos TSX. La compilación integral Next.js requiere instalar las dependencias del proyecto.
