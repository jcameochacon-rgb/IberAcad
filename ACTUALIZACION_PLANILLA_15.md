# Corrección de planillas y filtros de docentes · 28 de noviembre de 2026

## Qué se corrigió

La planilla invocaba el registro individual por cada estudiante; cada invocación volvía a consultar la lista del curso y sus notas. En SIA-Iberdrola se observaron cancelaciones por tiempo de espera. La consulta de Artes Plásticas de Mariela se midió con el rol autenticado de administración: 10,47 segundos antes y 0,58 segundos después. Son mediciones puntuales de base de datos, no una garantía de tiempo de carga de toda la página.

La lectura ahora obtiene las notas y datos compartidos por lote. El guardado adquiere los bloqueos de las matrículas antes de validar una única instantánea del lote. Se mantienen los permisos RLS, las versiones para detectar cambios simultáneos, el cierre trimestral y la auditoría. No se cambiaron ni borraron calificaciones durante la revisión de la base real.

## Ya aplicado a SIA-Iberdrola

La actualización `15_planilla_rendimiento.sql` ya está aplicada a tu Supabase. Se verificaron los tres trimestres de Artes Plásticas de Mariela y Ciencias Naturales de Raquel: las seis consultas devolvieron sus nueve estudiantes sin error. También se verificó que la versión de una fila coincide con la del registro individual anterior.

Para comprobar la carga en tu aplicación actual, recarga la página y vuelve a elegir curso, trimestre y materia. No necesitas volver a crear docentes ni estudiantes.

## Actualizar la aplicación

1. Conserva tus archivos `.env.local`, la configuración de Expo y cualquier cambio propio posterior a la versión anterior.
2. Incorpora esta versión del código. Los archivos de interfaz modificados están en:
   - `apps/web/src/components/academic/grade-workspace.tsx`
   - `apps/web/src/lib/academic-workspace.ts`
   - `apps/web/src/app/panel/calificaciones/planilla-actions.ts`
   - `apps/web/src/app/workspace-theme.css`
3. En desarrollo, detén y vuelve a iniciar `npm run dev`. En Vercel, publica un nuevo despliegue con el código actualizado.
4. Los cambios web aparecen en el APK que abre esa misma URL; no requieren recompilar el APK.

## Uso de los filtros

En Registrar, Consultar y Editar calificaciones, Administrador y Personal Administrativo pueden elegir **Docente → Buscar**. Se despliega una barra adicional para escribir nombres o apellidos en cualquier orden, sin distinguir mayúsculas ni tildes.

**Estado del docente** ofrece Todos, Activo e Inactivo y se combina con nombre, gestión, nivel, paralelo y materia. Refleja el estado de la ficha del docente; no el estado de publicación de la nota. Los docentes sin asignaciones en la gestión no producen cursos en esta pantalla. Las consultas históricas conservan las asignaciones de docentes inactivos. Limpiar filtros restablece las selecciones y oculta el buscador adicional.

Los docentes, estudiantes y familias conservan sus permisos y no reciben filtros para buscar cuentas ajenas.

## Instalación en otra base

Si la base ya tiene la actualización 14, ejecutar solamente `supabase/15_planilla_rendimiento.sql`. En una instalación nueva, aplicar las migraciones en orden. No volver a ejecutar la actualización 14 después de la 15, porque reemplazaría las funciones optimizadas por las anteriores. El script 15 es repetible y no altera datos académicos.

## Validación

- 19 pruebas de gestión y permisos y 12 de planillas aprobadas.
- 91 pruebas web aprobadas; lint y compilación de producción correctos.
- Pruebas de interfaz con datos ficticios: búsqueda desplegable, combinación con estado, limpieza, presentación móvil y registro/edición/consulta de calificaciones.
