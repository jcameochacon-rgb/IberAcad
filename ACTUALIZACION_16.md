# IberAcad · Planillas institucionales y mejoras de uso

Esta actualización conserva las personas, cuentas, matrículas, asignaciones, notas y asistencias existentes. El registro de personas nuevas requiere correo e invitación; no elimina las fichas antiguas que aún no tengan acceso.

## Corrección de «Periodos superpuestos» (1 de diciembre de 2026)

La primera entrega de la migración 16 actualizaba las horas fila por fila y podía generar un cruce transitorio entre los periodos antiguos y los nuevos. Esta versión corrige el cambio conjunto dentro de la transacción, conserva los UUID y horarios asignados y verifica las horas finales antes de restaurar el validador. No modifica la función de validación general ni desactiva RLS.

Si la primera ejecución falló con ese error, abre una consulta nueva en SQL Editor y ejecuta **todo** el archivo `supabase/16_planillas_institucionales.sql` de esta versión, desde `begin;` hasta `commit;`. Sustituye el archivo anterior; no ejecutes solo fragmentos ni borres periodos o asignaciones. Al estar dentro de una transacción, la ejecución fallida no confirmó cambios parciales.

Se reprodujo el error anterior con seis periodos ya configurados y un horario asignado. Tras la corrección, las 39 pruebas de base de datos pasan y comprueban que se mantienen los identificadores, el horario y la protección frente a nuevos cruces.

## Instalar la actualización

1. Sustituye el código anterior por este proyecto, conservando tus variables de entorno privadas y la configuración de tu proyecto Expo. El ZIP no incluye claves.
2. En la raíz del proyecto, ejecuta `npm ci`.
3. En Supabase → SQL Editor, ejecuta completo **supabase/16_planillas_institucionales.sql**, sobre la base que ya tiene las actualizaciones 14 y 15. Es una transacción: si falla, no continúes con fragmentos; revisa el error antes de repetir. El mismo contenido está en la migración `20261201000029_planillas_institucionales.sql`; usa un solo mecanismo de instalación.
4. Ejecuta `npm run typecheck`, `npm run test` y `npm run build`.
5. Publica la web en Vercel. Conserva la URL HTTPS pública, las claves de Supabase y la configuración de Turnstile que ya funcionaban.
6. Comprueba desde una cuenta Administrador las consultas y un registro de prueba. Las pruebas incluidas utilizan una base PostgreSQL local simulada, no envían correos y no alteran Supabase.

La migración de esta entrega **queda pendiente de ejecutar en tu Supabase**. La confirmación del conector venció y no se aplicó. La web publicada tampoco se ha sustituido automáticamente.

## Cambios de docentes y cuentas

- Ya no aparecen “Registrar solo la ficha, sin cuenta de acceso” ni “Vincular una cuenta a una ficha existente”. Los nuevos registros pasan por la creación de ficha y cuenta con correo.
- Consultar conserva los filtros académicos, disponibilidad y carga semanal; “Apellido” aparece una sola vez como opción.
- Desactivar solo muestra docentes activos y el servidor rechaza desactivar de nuevo una ficha inactiva.
- Editar muestra el estado. Solo cuando el docente está inactivo aparece la acción Reactivar docente; también reactiva su cuenta vinculada de docente.
- Se conservan sus asignaciones e historial. Revisa horarios antes de reutilizar una asignación.
- Los selectores, confirmaciones y mensajes de campos obligatorios usan el diseño azul y turquesa. El aviso de cerrar/recargar una pestaña con cambios pendientes lo controla el navegador por seguridad; la navegación interna usa el diálogo de IberAcad.
- La carga de navegación se muestra como una ventana superpuesta. También detecta cambios de acción en una misma ruta.

## Asistencia mensual

Abre Control de asistencia → Registrar, Consultar o Editar y activa Modo tabla Excel.

1. Elige curso y gestión, y el mes correspondiente.
2. La tabla muestra estudiantes y días. A = asistencia, F = falta, R = retraso, L = licencia.
3. Haz clic en una celda para alternar las marcas o escribe A/F/R/L con la celda enfocada. El botón A del encabezado marca presentes a todos los estudiantes vigentes ese día.
4. Completa los estudiantes de cada día modificado y pulsa Guardar y publicar días modificados.
5. Registrar conserva jornadas existentes; utiliza Editar para corregirlas. Los totales se calculan por estudiante. Una celda vacía significa sin registro, no falta.

No se permiten fines de semana, fechas futuras ni fechas fuera de la matrícula. Los demás días y registros permanecen intactos. Si alguien modificó los datos durante la edición, se exige recargar para evitar sobrescribirlos.

## Calificaciones por actividades

Abre Gestión de calificaciones → Registrar / Consultar / Editar y activa Modo tabla Excel. Selecciona curso → trimestre → materia.

- El encabezado muestra institución, nivel, campo, área, docente, curso, paralelo, gestión, trimestre y turno.
- Añade columnas con el nombre de cada actividad en SER /10, SABER /45 y HACER /40. Las actividades pertenecen a esa materia y trimestre.
- La planilla calcula el promedio redondeado de cada dimensión, el subtotal /95, la autoevaluación /5, puntos extra y la nota final, con límite 100. Se aprueba desde 51.
- Los campos vacíos no se convierten en cero. Debe haber actividades completas en las tres dimensiones para publicar por actividades.
- Al escribir se selecciona la fila; se pueden guardar una o varias. Editar exige un motivo de corrección.
- Añadir una actividad cambia el promedio: tras la confirmación, las notas publicadas de esa materia y trimestre pasan a borrador para completarlas y volver a publicarlas. No se borran sus puntajes.
- Las notas anteriores registradas directamente por dimensiones se conservan y se identifican como “Cierre por dimensiones”. Al editar sus actividades y publicar, el total se recalcula con esas actividades.
- Consultar es de solo lectura. Las familias y estudiantes solo reciben los registros autorizados; no basta con ocultar botones.

## Trimestres, plazo adicional y reapertura

La base de datos valida el plazo en cada escritura; no depende de que el navegador esté abierto ni de una tarea programada.

- Plazo adicional inicial: **7 días calendario** después de fecha_fin, inclusive.
- Ejemplo: un trimestre que termina el 30 de noviembre permite cargar hasta el 7 de diciembre inclusive. Desde el 8 de diciembre se bloquean las escrituras, salvo reapertura vigente.
- Un trimestre marcado CERRADO se bloquea inmediatamente. La interfaz muestra el estado efectivo aunque el valor guardado todavía diga ABIERTO.
- Administrador → Gestión de calificaciones → Editar → elegir curso y trimestre → **Opciones avanzadas · Plazos y reapertura de emergencia**.
- Indica una fecha/hora de vencimiento en hora de Bolivia y un motivo de al menos 10 caracteres. El vencimiento debe estar dentro de los próximos 30 días. Queda auditado.
- También se puede ajustar el plazo adicional de 0 a 30 días. El personal administrativo y los docentes no pueden extenderlo.
- No se reabre automáticamente una gestión, curso o asignación inactivos.

## Catálogos institucionales

Las nueve áreas activas son Matemática, Lenguaje, Ciencias Naturales, Ciencias Sociales, Artes Plásticas, Religión, Educación Física, Educación Musical y Técnica Vocacional. Se cambia “Valores” por “Religión” conservando su identificador cuando corresponda. Las áreas anteriores ajenas al catálogo se inactivan, sin borrar su historial.

Los periodos se fijan en la base de datos y en nuevas gestiones:

| Periodo | Horario |
|---|---|
| 1 | 14:00–14:40 |
| 2 | 14:40–15:20 |
| 3 | 15:20–16:00 |
| Pausa | 16:00–16:05 |
| 4 | 16:05–16:45 |
| 5 | 16:45–17:25 |
| 6 | 17:25–18:05 |

Se pueden distribuir materias y docentes en estos periodos, pero no modificar las áreas ni la duración de los periodos desde el sistema.

## Informes y exportaciones

Informes y reportes → **Abrir planillas institucionales** permite abrir datos de estudiantes, asistencia mensual y calificaciones por materia. Se conservan los encabezados, grupos y datos del documento de referencia, con los colores de IberAcad y anchos adaptados al contenido. No se copian los nombres ni puntajes de ejemplo del Word a la base real.

El informe trimestral muestra aprobados, reprobados, pendientes de publicación, avance de temas y dificultades/logros. Desde el apartado de seguimiento se registran temas u observaciones de estudiantes autorizados, dentro de un trimestre habilitado. La visibilidad de una observación a la familia es explícita; no se publican por defecto.

Cada planilla ofrece Word (.docx), Excel (.xlsx), PDF y CSV. Son archivos reales del formato indicado, con encabezados y datos visibles para la cuenta. Los documentos amplios se exportan horizontalmente para que quepan las columnas. Excel congela encabezados e incorpora filtros. Las exportaciones representan una instantánea, incluidos valores que estén en edición; guarda primero si necesitas un informe definitivo.

La matrícula local organiza el historial de IberAcad; no sustituye ni envía datos al sistema RUDE/SIE del Ministerio.

## Android

Los cambios visuales y académicos se cargan desde la web publicada. Para que el nuevo botón de exportación pueda guardar/compartir DOCX y XLSX dentro de la app, **genera una nueva APK** con esta versión de `apps/mobile`; incluye el nuevo receptor de archivos. La URL móvil debe apuntar a tu dirección pública de Vercel.

Desde `apps/mobile`, usa tu configuración EAS existente y ejecuta `eas build --platform android --profile preview`. No se ha generado ni firmado una APK en esta entrega. Mientras actualizas la APK, puedes descargar los informes desde el navegador del teléfono.

## Referencias de implementación

- Plantilla aportada: planillaAsistenciaCalificacionesDatos.docx (datos, asistencia y calificaciones).
- Reglas académicas: entrevista y aclaraciones del usuario: nueve áreas, seis periodos, pausa tras el tercero, aprobación desde 51, máximo 100 y siete días de gracia.
- Campos curriculares: Ministerio de Educación, Programa de Primaria, p. 8: https://www.minedu.gob.bo/files/publicaciones/ver/dgep/2021/ProgPrimaria2021.pdf. Se conservan los nombres de las áreas indicados por la institución.
