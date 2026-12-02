# Actualización 20 — Fondo del splash durante la navegación

Base: actualización 19. No modifica las calificaciones, las exportaciones ni Supabase.

## Causa y cambios
- El archivo especial `apps/web/src/app/panel/loading.tsx` creaba un límite de Suspense por ruta. Al cambiar de segmento, Next podía sustituir el panel anterior por el fallback, dejando el diálogo sobre un fondo uniforme. Se eliminó ese archivo deliberadamente.
- `panel/layout.tsx` conserva un único límite estable de Suspense y el control de acceso original. Su fallback se reserva para la carga inicial, cuando todavía no existe un panel visible.
- `SystemFeedback` inicia las navegaciones internas mediante `useTransition`, de modo que el splash superpuesto permanece mientras React prepara el destino y desaparece al terminar la transición. Se conserva el diálogo de cambios sin guardar, los callbacks de los enlaces y la navegación a archivos CSV. Atrás/adelante tienen un indicador independiente, con recuperación de seguridad de 30 s si no hay confirmación de cambio de URL.
- El fondo real (incluido el pie de página) permanece visible bajo el overlay durante la navegación. Se evita superponer dos splash en la carga inicial. No se clona el DOM ni se guardan capturas de datos académicos.

## Instalación
Extraer el ZIP en una carpeta nueva y conservar `.env.local` (y `.git`, si se desea conservar el repositorio). Si se reemplazan archivos sobre una carpeta antigua, **eliminar manualmente** `apps/web/src/app/panel/loading.tsx`: copiar encima no borra archivos que ya no están en el ZIP. Reiniciar el servidor de desarrollo; si se necesita, eliminar `apps/web/.next` para limpiar la caché de compilación. No requiere SQL.

## Pruebas
Se incluye `tests/browser/loading-background.spec.ts`, una prueba de navegador que retrasa el destino y comprueba que el panel Consultar siga visible bajo un solo splash hasta que Editar se renderice. Ejecutar con `npm run test:e2e -- tests/browser/loading-background.spec.ts` desde la raíz con las dependencias instaladas. El entorno de entrega no dispone de las dependencias del proyecto, por lo que esa prueba no se ha ejecutado aquí. Se verifica la sintaxis TypeScript de los archivos modificados y la integridad del ZIP.

Una recarga completa o la primera apertura no puede mostrar una pantalla anterior que ya no está montada en el navegador. El splash inicial sigue disponible en esos casos. El comportamiento de las transiciones depende de la carga y del router; debe validarse en navegador.
