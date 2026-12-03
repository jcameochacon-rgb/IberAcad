# IberAcad · Actualización 17 — Gestión de calificaciones

## Instalación (base de datos existente)
1. Verifica que las actualizaciones 14, 15 y 16 estén aplicadas en Supabase. Haz una copia de seguridad antes de actualizar.
2. Abre Supabase → SQL Editor → New query, pega todo el contenido de `supabase/17_historial_puntos_extra.sql` y ejecuta Run. Si gestionas las migraciones con CLI, utiliza la migración `20261201000030_historial_puntos_extra.sql` en vez de ejecutar el archivo manualmente. No hace falta ejecutar ambos.
3. Sustituye los archivos del proyecto conservando tus `.env.local`, configuración de Git y claves. Desde la raíz ejecuta `npm ci` y `npm run dev`. Para publicar utiliza el flujo de Git/Vercel existente.

## Cambios
- Eliminado el enlace Gestionar actividades y puntos extra de la vista normal. Se conserva la gestión de actividades en modo tabla Excel.
- Encabezado institucional con metadatos en celdas, usando colores de IberAcad, en ambas vistas.
- Columnas de selección, numeración, estudiante y su encabezado sincronizadas al desplazar horizontalmente. En pantallas amplias, Resultados, Final /100, Situación y Registro (si se activa) se fijan a la derecha. En paneles menores de 760 px se liberan las columnas derechas para dejar espacio a las notas.
- Planilla sin altura máxima ni desplazamiento vertical interno; la página crece con las filas. Desplazamiento horizontal independiente.
- Final verde desde 51, rojo de 0 a 50, gris cuando está pendiente. Se conserva el máximo de 100.
- Puntos extra en las tarjetas del modo normal, con motivo requerido si son positivos. Guardado transaccional con versión y auditoría; se preservan las actividades anteriores.
- Los desplegables se reposicionan al desplazarse y se cierran si el selector sale de pantalla.
- Switch Registro en Consultar para Director, Secretaría y docentes autorizados: columna con icono en ambas vistas (tabla compacta al activar Registro en modo normal). El historial presenta hasta los 200 movimientos más recientes disponibles de la auditoría, con fecha/hora de Bolivia, actor, publicación, corrección y cambios de notas. No se abre la auditoría general ni se muestran nombres de personal a estudiantes/padres.
- Exportación eliminada de Gestión de calificaciones, conservada en Informes y reportes.

## Comprobaciones
Se comprobó la sintaxis de los 9 archivos TypeScript modificados mediante transpileModule y se ejecutaron 10 casos del cálculo de notas/extras (todos correctos). Se verificó la sintaxis JS del test de BD y la identidad de los dos archivos SQL de instalación. Se añadieron pruebas de integración para guardado, límite, auditoría y permisos.

No se pudieron instalar las dependencias: la caché npm no contenía todos los paquetes y el entorno no resuelve registry.npmjs.org. Por ello no se ejecutaron el build completo, pruebas PGlite/Vitest ni pruebas visuales en navegador. La migración no se ha ejecutado en la base de datos real.

## Pruebas recomendadas tras instalar
- `npm run typecheck`, `npm test`, `npm run build`.
- Consultar/Editar: usar un curso con varias actividades; desplazar horizontalmente y comprobar encabezados/columnas, así como la ausencia de scroll vertical interno.
- Comprobar finales 40, 51 y 100; guardar puntos extra de 8 con motivo, recargar y verificar persistencia. Confirmar que no se guarda un extra positivo sin motivo.
- Consultar → Registro: abrir historial como Director y docente de la materia; comprobar actor/fecha/hora. Verificar que un docente ajeno y las familias no pueden consultar ese historial.
- Abrir un filtro y desplazar la página, revisar el anclaje; comprobar que Informes y reportes conserva las exportaciones.
