# Actualización 19 — Límites inmediatos de calificaciones

Basada en la actualización 18, sin cambios en el esquema ni en los datos de Supabase.

## Cambios

- Los campos de las actividades de SER (0–10), SABER (0–45), HACER (0–40), autoevaluación (0–5) y puntos extra (0–100) rechazan inmediatamente una entrada inválida y conservan la última entrada válida, sin convertir un valor excesivo en la nota máxima.
- Validación compartida por las vistas Excel y normal y por el formulario individual anterior; también se validan los filtros de nota mínima y máxima (0–100).
- Se mantienen el cero como nota registrada, el campo vacío como pendiente y hasta dos decimales. No se admiten negativos ni notación científica.
- Los promedios editados y el total solo se calculan con notas válidas. El resultado final conserva el límite de 100.
- Se conserva la validación de publicación del cliente y la validación RPC de cada criterio, autoevaluación y puntos extra de las versiones SQL ya existentes.

## Instalación

Reemplaza los archivos de la actualización 18 sin eliminar tu `.env.local` ni tu repositorio `.git`. Si ya instalaste las actualizaciones SQL anteriores, no ejecutes un SQL nuevo. Reinicia el servidor de desarrollo (`npm run dev`); si faltan dependencias, ejecuta primero `npm ci`.

## Verificación

77 comprobaciones independientes con Node: límites de las cinco clases de nota, decimales, cero, vacío, exceso, números negativos, notación científica y estado badInput del navegador. Sintaxis TypeScript comprobada en los cuatro archivos modificados, y comprobación estricta de tipos de la utilidad compartida. Se añadieron pruebas Vitest para ejecutar con `npm run test:web` cuando las dependencias estén instaladas.

No se ejecutó la aplicación, una prueba de navegador, la compilación completa ni la base de datos remota. Prueba manualmente en Registrar y Editar, en ambos modos: escribe 10 y luego intenta añadir un dígito en SER; pega 1211; prueba los límites de SABER, HACER, autoevaluación y puntos extra; comprueba que el campo se pueda borrar y que la nota final no supere 100.
