# Actualización 24 — Informes y reportes

Base: IberAcad_actualizacion_23.zip. No se modifican módulos de usuarios, docentes, estudiantes, horarios, asistencia, calificaciones ni asignaturas. El único cambio de navegación compartida se limita a la rama Informes y reportes; los estilos añadidos son específicos de informes.

## Navegación
- Calificaciones: estudiante (paralelo → estudiante → trimestre), materia (materia → curso → docente), docente (docente → materia → curso), curso (curso → materia → docente), editar anterior y mostrar informes.
- Asistencias: materia, docente, curso, editar anterior y mostrar informes; el trimestre determina automáticamente el intervalo.
- Generales: datos de estudiantes (curso, mes, búsqueda) y estadísticas (curso, materia, docente, trimestre). El avance curricular previo permanece accesible desde estadísticas.
- Los enlaces anteriores de planillas y trimestral redirigen o abren la opción equivalente. Los informes antiguos guardados con rangos personalizados conservan sus consultas anteriores; pueden editarse sin migrar ni perder sus parámetros.

## Formatos
- Escudo existente `public/colegio/iberdrola_escudo.jpg`, cabecera en cuadros y línea de firma RESPONSABLE en vista previa, XLSX, DOCX y PDF del nuevo espacio de informes.
- Calificaciones: formato institucional previo carta horizontal, con dimensiones y criterios existentes. El reporte individual agrupa las materias autorizadas en filas. Solo notas publicadas.
- Asistencia: fechas de lunes a viernes agrupadas por mes, sin fines de semana; solo jornadas publicadas, celdas vacías sin registro. A3 horizontal con celdas compactas, impresión ajustada a una página de ancho (puede ocupar varias páginas por cantidad de estudiantes). La base registra asistencia por curso/jornada, no por materia ni docente: dichos filtros identifican el curso y su asignación, no atribuyen asistencias independientes.
- Los informes guardados usan `reportes_guardados`, separados por tipo. Guardan parámetros de consulta, no una copia congelada de las notas. Se preservan RLS y permisos de administración (Dirección y Secretaría). Docentes consultan y exportan datos autorizados.

## Instalación
No requiere SQL nuevo. Preservar `.env.local` y `.git`. Ejecutar `npm ci` y `npm run build --workspace apps/web` antes de publicar. No se modificó la base de datos ni se desplegó a Vercel.

## Verificación
- TypeScript estricto de los módulos puros de informes y planillas.
- 18 aserciones ejecutadas en Node: categorías, orden de filtros, fechas, exclusión de fines de semana y borradores, deduplicación, totales, geometría.
- Prueba `apps/web/src/lib/report-workspace.test.ts` añadida para Vitest.
- Sintaxis TypeScript/TSX de toda la web comprobada y comparación de archivos con actualización 23.
- Pendiente: compilación completa, verificación visual en navegador, consulta con cuentas reales y apertura/impresión de los tres formatos exportados. El registro npm no resuelve DNS en el entorno de trabajo.
