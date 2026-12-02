# Validación de la actualización 16

Validación realizada el 1 de diciembre de 2026 sobre esta entrega:

- Base PostgreSQL local (PGlite): 39 pruebas aprobadas, incluidas reglas de plazo, permisos, catálogos, actividades y asistencia mensual.
- Web: 89 pruebas aprobadas.
- Lint, comprobación de tipos web/móvil y compilación de producción: correctos.
- Exportación del paquete Android de Expo: correcta. No equivale a una APK compilada o firmada.
- Prueba en navegador con cuentas y base local ficticias: filtros de docentes, exclusión de docentes inactivos al desactivar, columnas de actividades, cálculo 88/100 y publicación, asistencia mensual, informe trimestral, confirmación personalizada y vista móvil de 390 px.
- Descargas verificadas: DOCX, XLSX, PDF y CSV para asistencia, calificaciones e informe trimestral (12 archivos).
- Inspección visual de documentos Word renderizados: asistencia y calificaciones.

Las pruebas no enviaron correos ni cambiaron los registros del colegio. Supabase y Vercel aún requieren los pasos de instalación de ACTUALIZACION_16.md. La migración 16 no está aplicada a la base remota.

Corrección de periodos: se reprodujo el fallo original y se volvió a ejecutar la suite de base de datos con la corrección; se comprueba que los seis periodos conservan sus UUID y el horario existente, y que el validador sigue rechazando solapamientos.
