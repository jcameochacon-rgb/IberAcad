# Actualización 23 — integración selectiva Ángel

Base: IberAcad_actualizacion_22.zip. Fuente de cambios: IberAcad-angel.zip.

## Gestión de usuarios
- Buscador por nombre, CI y correo (cuando Auth está configurado), filtros por rol y estado y paginación en Editar.
- Edición integral de ficha personal, RUDE/género/fecha cuando corresponda, especialidad, rol, estado y correo. El servidor usa las RPC académicas existentes, control de versiones y permisos del actor. La clave secreta nunca se entrega al cliente.
- Conserva el diálogo de éxito, reenvío de invitación y desactivación sin eliminación de la identidad. Si solo se guardan algunos cambios, la respuesta indica expresamente qué parte falló; las operaciones de Auth y de la base de datos no son una transacción única.
- No se reintroducen creación sin correo ni vinculación de fichas existentes del ZIP Ángel: contradicen la regla de registro obligatorio de la versión base.

## Control de horarios
- Disponibilidad semanal de cada docente en todos los cursos de la gestión, carga semanal y advertencias de cruces del docente o curso. Al editar se excluye el propio bloque. Los periodos ocupados no se ofrecen como disponibles; la base de datos sigue validando los cruces al guardar.
- Si no se puede consultar la disponibilidad se advierte que el servidor hará la validación.
- Se conservan la consulta existente, el retiro de bloques y los seis periodos institucionales fijos.

## Instalación y verificación
- Conservar .env.local y .git. No se introducen nuevas dependencias ni migraciones; se presupone que están instaladas las actualizaciones SQL previas.
- La versión mantiene la corrección PaperSize de la actualización 22 y los demás archivos del proyecto base. No reinstalar panel/loading.tsx si quedó de una versión antigua.
- Ejecutar desde la raíz: `npm ci`, `npm run build --workspace apps/web`, `npm run test --workspace apps/web` y `npm run dev`.
- Verificación realizada: análisis sintáctico TypeScript/TSX de 155 archivos, comparación de archivos con ZIP base, integridad del ZIP. Se agregaron pruebas unitarias de permisos y actualización integral; no ejecutadas por falta de dependencias. Falta typecheck completo y prueba real de edición/publicación/horarios en navegador.
- Comprobar en modo Director y Secretaría edición de ficha, cambio de email autorizado, mensaje de error parcial, filtro de rol/estado, carga de horario, conflicto docente en otro curso, edición del propio bloque y retiro. Confirmar que Gestión de Calificaciones conserva ambas vistas y exportaciones y que la navegación sigue mostrando el splash sobre el contenido previo.
