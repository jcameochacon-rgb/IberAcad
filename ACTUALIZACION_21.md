# Actualización 21 — Carga durante la publicación de calificaciones

Base: actualización 20. No hay cambios SQL, de dependencias ni de permisos.

- Los botones Registrar y publicar y Actualizar y publicar, tanto en la vista normal como Excel, usan el mismo ActivityWorkbook. Se mantiene la validación y confirmación previa de publicación.
- Después de confirmar se abre un diálogo modal nativo que reutiliza el diseño de AcademicLoading (logo, spinner, barra indeterminada, fondo borroso real) y muestra el tipo de operación y el número de estudiantes. La página no se reemplaza y los controles del fondo quedan inactivos. Escape no cierra el diálogo durante el guardado.
- La carga permanece mientras se espera la respuesta y se actualiza la planilla. Se cierra en finally, antes de emitir el evento de éxito existente, únicamente si la publicación fue confirmada por el servidor. Si falla, se conserva el borrador y se muestra el error existente. Si la publicación fue exitosa pero falla la recarga de datos, se bloquea la planilla hasta recargar para evitar guardar con versiones obsoletas.
- El diálogo vive en SystemFeedback, fuera del contenido de la planilla. No se modifica el comportamiento de navegación de la actualización 20.

## Instalación
Conservar `.env.local` y `.git`. Si se copia sobre una versión anterior a 20, eliminar `apps/web/src/app/panel/loading.tsx` (archivo retirado en 20). Reiniciar `npm run dev`. No requiere SQL.

## Verificación
Se comprobó la sintaxis TypeScript de los componentes modificados y del nuevo test. `tests/browser/grade-publication-feedback.spec.ts` verifica el diálogo mediante eventos de UI, sin escribir calificaciones; ejecutar con `npm run test:e2e -- tests/browser/grade-publication-feedback.spec.ts`. No se ejecutó en este entorno sin las dependencias del proyecto. Verificar además una publicación real con datos DEMO en ambos modos y un fallo de guardado. No se modificó el tiempo máximo de ejecución de Supabase.
