# Actualización 18 — IberAcad

Base: `IberAcad_actualizacion_17.zip`. No modifica los datos de Supabase hasta instalar el SQL y realizar acciones autorizadas.

## Instalación
1. Haz respaldo de tu base y conserva `.env.local`, `.git` y cualquier configuración local.
2. Si no aplicaste la actualización 17, ejecuta primero `supabase/17_historial_puntos_extra.sql` en Supabase SQL Editor (la 16 es requisito previo).
3. Ejecuta `supabase/18_criterios_ser.sql` una sola vez (es idempotente). Si administras migraciones por CLI, la misma definición está en `supabase/migrations/20261202000031_criterios_ser.sql`.
4. Sustituye los archivos del proyecto con esta versión y ejecuta `npm ci`, `npm run dev`. Verifica con `npm run typecheck`, `npm run test:web`, `npm run build` antes de publicar.

## Calificaciones
- Las vistas normal y Excel comparten criterios, notas, cálculo y guardado por lotes. Los promedios no son campos editables.
- SER: Asiste puntualmente a clases; Demuestra responsabilidad en sus tareas; Demuestra respeto en aula. Se inicializan al abrir una planilla editable nueva sin calificaciones ni criterios SER históricos.
- Si la planilla ya tiene datos, se pide confirmación antes de añadir los criterios faltantes. Las notas anteriores no se borran: los criterios SER históricos se conservan y siguen participando en el promedio; debe decidirse una migración institucional antes de retirarlos. Añadir criterios pasa las notas publicadas a borrador, como en el flujo de actualización 16. Deben completarse las nuevas actividades y publicar de nuevo; no se fabrican puntuaciones.
- En Excel: botones + en SABER y HACER, desaparecen selección de filas y el desplegable de añadir actividades. Solo se guardan filas con cambios efectivos, incluidas las que quedaron ocultas por filtros. Correcciones requieren motivo. Las notas se validan con rangos y hasta dos decimales; máximo final 100.
- Normal: fichas desplegables, progreso de actividades, promedios calculados, resultados, autoevaluación, puntos extra y motivo; historial integrado en la cabecera de cada estudiante. Ambas vistas usan el historial real de la actualización 17.
- Confirmaciones: diálogo de éxito tras creación/edición de cuentas y guardado de fichas, y al guardar calificaciones; no se muestra como éxito ante errores.

## Docentes
- Curso muestra paralelo y gestión para distinguir opciones. Paralelo funciona como filtro alternativo cuando no se seleccionó un curso. Disponibilidad y carga semanal también se muestran en edición. Se conservan las reglas de activación/desactivación y acceso por rol.

## Informes
Informes y reportes → Registros institucionales → Calificaciones por materia. Selecciona materia y trimestre; el contenido Registro de calificaciones por materia muestra vista previa y exportación Excel, Word y PDF. Se usa una geometría común con encabezados agrupados y verticales, colores del Word de referencia, carta horizontal, promedios, total, autoevaluación, trimestral, extra, final y situación. Solo se exportan notas publicadas; borradores permanecen pendientes. Las actividades son dinámicas. Excel y Word usan Arial Narrow; el PDF usa Helvetica estándar (no se redistribuyen fuentes). El formato se adapta a los nombres y cantidad de actividades, por lo que no se garantiza una coincidencia píxel por píxel con la captura original.

## Verificación
- Análisis sintáctico TypeScript de todos los archivos de apps/web/src y packages/shared/src.
- Siete escenarios del modelo de planilla (0, 1, 3, 8, 10, 20, 32 actividades por dimensión), validando cuadrícula, celdas combinadas verticales, nota cero, borradores, reprobación y nota final 100.
- No se pudo instalar npm (DNS EAI_AGAIN), ejecutar typecheck/build completos, probar Supabase en vivo ni comprobar las exportaciones reales en Word/Excel/PDF. No se efectuaron cambios en la base de datos de producción.

## Pruebas manuales recomendadas
1. Abrir una planilla nueva y revisar los tres criterios SER. Agregar una actividad SABER y una HACER; registrar dos estudiantes y verificar cálculo, publicación y confirmación.
2. Editar una sola actividad de un estudiante, filtrar para ocultarlo, guardar; verificar que otras notas no cambien. Abrir historial en Excel y en normal.
3. Registrar y editar una cuenta y una ficha docente; comprobar que los errores no disparen el diálogo de éxito. Desactivar y reactivar un docente de prueba.
4. Exportar los tres formatos desde Informes. Revisar impresión, columnas, saltos de página y notas contra Supabase. Probar con un trimestre de datos de demostración antes de utilizarlo en producción.
