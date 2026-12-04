# Actualización 35 — Registro de Estudiantes y PDF del resumen

Base: IberAcad_actualizacion_34.zip. Integración selectiva del ZIP de Mariela (únicamente Registro de Estudiantes).

- Registro de estudiantes: selector Activo/Inactivo, confirmación y cambio de estado de la ficha mediante la RPC existente `guardar_ficha_academica`, conservación de matrícula, vínculos e historial. La operación cambia el estado de la ficha, no revoca por sí sola la cuenta de acceso.
- Se conservan filtros, campos y correo obligatorio de la versión 34. El alta desde este módulo fija el rol Estudiante tanto en la interfaz como en la acción de servidor.
- Control de Asistencia: archivos, permisos, navegación y acción de eliminación idénticos a la versión 34. No se incorporan los cambios de asistencia de Mariela.
- Resumen: descarga de PDF real con `pdf-lib` (dependencia existente), en A4 horizontal, con escudo, encabezado institucional, cuenta, gestión, indicadores, tablas de todos los registros cargados en el resumen, salto de página, encabezados repetidos y numeración. Se respeta el alcance de datos de la cuenta, no se descarga el historial completo si el resumen solo contiene registros recientes. Compatible con el puente de archivos móvil existente.

## Instalación
Conservar `.env.local` y los datos de Supabase. No se requiere SQL nuevo. Si aún no se ejecutó la migración de la actualización 33, sigue siendo necesaria para guardar informes de docentes.

Desde la raíz, ejecutar `npm run build` antes de subir el proyecto a Vercel.

## Verificación
- Comparación de archivos contra el ZIP 34, sin modificaciones a archivos propios de asistencia y con acciones de asistencia idénticas.
- Sintaxis de 188 archivos TypeScript/TSX: sin errores.
- Permisos de asistencia comprobados para los cinco roles.
- Simulación de la generación PDF con un doble de `pdf-lib`: 510 filas sintéticas distribuidas entre cuatro casos (incluido vacío), comprobación de límites de página, inclusión de filas y numeración.
- Pendientes: compilación completa de Next.js, render real del PDF con las dependencias instaladas y pruebas de operaciones contra Supabase. No se ejecutaron cambios en la base de datos ni despliegues.
