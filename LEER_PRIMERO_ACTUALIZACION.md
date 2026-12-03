# Actualización: filtros docentes y planilla de calificaciones

**Esta entrega SÍ necesita SQL nuevo.** Las indicaciones antiguas de “sin SQL adicional” que aparecen más abajo solo corresponden a la actualización visual anterior.

1. En Supabase → SQL Editor, ejecuta el contenido completo de `supabase/14_docentes_planilla.sql` una vez. Es la misma migración que `supabase/migrations/202611280001_planilla_docentes.sql`: usa una de las dos vías, no ambas. La migración es reaplicable y no elimina notas ni actividades.
2. Actualiza el código de tu repositorio con esta entrega conservando tus variables de entorno y vuelve a desplegar en Vercel.
3. Inicia sesión y prueba Gestión de docentes → Consultar y Gestión de calificaciones → Registrar / Consultar / Editar.
4. Si tu APK abre la misma URL pública, recibirá esta actualización web al recargar. Este cambio no modifica el paquete nativo ni requiere nuevas credenciales.

No se ha ejecutado el SQL ni se ha desplegado en tu proyecto real. Las pruebas utilizan cuentas y datos ficticios locales.

## Gestión de docentes

- Campo único de búsqueda por nombres, apellidos, CI o código de referencia de la ficha (DOC + identificador). Tolera acentos y búsquedas con varias palabras.
- Estado y gestión académica. Nivel: solo 1° a 6° de primaria; curso y paralelo dependientes; materia o área. El modelo existente identifica el curso por gestión, grado y paralelo: no se inventaron cursos ajenos a tus datos.
- Consultar incluye “Más filtros”: día, periodo con su hora real, solo docentes libres y carga mínima/máxima semanal. Muestra periodos y su equivalente en horas/minutos. Se cuentan clases del horario registrado, no horas contractuales ni otras actividades laborales.
- La búsqueda de reemplazo exige gestión, día y periodo con horas configuradas. Excluye docentes inactivos y ocupados. “Libre” no sustituye confirmar disponibilidad personal ni asigna automáticamente un reemplazo.
- Orden por apellido, curso o materia y páginas de 10/20. Las combinaciones académicas deben coincidir dentro de la misma asignación.
- Editar y Desactivar mantienen los filtros principales/académicos. Editar no cambia el estado ni asigna cursos o materias. El cambio de estado está separado en Desactivar docente y las asignaciones permanecen en su propio módulo.

## Gestión de calificaciones

1. Entra a la acción correspondiente y activa el interruptor **Modo tabla Excel**, arriba a la derecha. Desactivado muestra fichas individuales; activado muestra filas y columnas, cabecera y nombres fijos, y total calculado.
2. Escoge curso en las tarjetas, luego uno de los tres trimestres y la materia. Se muestran únicamente opciones autorizadas por la sesión.
3. Registrar incluye a todos los estudiantes con matrícula vigente en el trimestre, ordenados por apellido paterno, materno y nombres. Las notas existentes quedan en solo lectura: se corrigen desde Editar.
4. Completa **SER /10, SABER /45, HACER /40 y Autoevaluación /5**. Los puntos extra existentes se conservan, el resultado se redondea y tiene tope 100. Vacío significa pendiente, no cero.
5. Al escribir se selecciona esa fila. Puedes guardar una fila o varias seleccionadas, incluso de otras páginas. El sistema confirma la cantidad antes de publicar; un fallo revierte todo el lote. Las filas no seleccionadas no se modifican.
6. Editar permite corregir notas publicadas, exige motivo y guarda el historial. La despublicación, actualización y republicación ocurren dentro de una misma transacción. Un trimestre cerrado sigue protegido; debe reabrirse desde su gestión autorizada para corregir.
7. Consultar nunca muestra controles de escritura. Hay búsquedas por estudiante/CI/RUDE, estado de publicación, situación y rango de nota; la selección superior filtra gestión, nivel, paralelo, materia y docente (este último solo Administración y Secretaría).
8. Docentes trabajan con sus asignaciones; estudiantes consultan únicamente sus resultados publicados; padres/tutores consultan solo los hijos autorizados. Los permisos se aplican también en PostgreSQL, no solo en el menú.

### Compatibilidad con actividades y puntos extra

El modo rápido guarda el **cierre de cada dimensión** en columnas separadas, conserva las actividades y sus notas originales, y alimenta la misma vista de calificaciones que usan los reportes y el resumen. La suma se actualiza en pantalla y se vuelve a calcular en la base.

En Registrar y Editar se conserva el enlace **Gestionar actividades y puntos extra**. Esa vista permite trabajar como antes. Si una nota tiene cierre de planilla, muestra un aviso: guardar desde actividades sustituye ese cierre por los promedios de las actividades; no borra sus registros. Para conservar el cierre manual, usa la planilla. Las versiones evitan sobrescribir cambios hechos por otra persona.

## Criterios de diseño consultados

Se adaptó la organización por curso y estudiantes en filas de [Microsoft Teams for Education](https://support.microsoft.com/en-us/teams/education/track-student-progress-in-the-grades-tab), y la búsqueda por identidad, filtro por grupo, paginación y edición directa del [libro de calificaciones de Moodle](https://docs.moodle.org/501/en/Grader_report). La disponibilidad docente se deriva del horario semanal de IberAcad; no se infiere disponibilidad laboral externa.

## Verificación de esta entrega

Compilación web, ESLint, pruebas de cálculos/filtros, pruebas PostgreSQL con RLS, guardado atómico, conflictos, publicación, conservación de extras y actividades, cierre trimestral y revisión en navegador de escritorio/celular. Las pruebas no reemplazan la aplicación del SQL en tu Supabase.

---

# Notas de entregas anteriores

# IberAcad — actualización institucional y de perfiles

Base: el ZIP `IberAcad_Web_Movil_contrasena_corregida (1).zip` entregado por el usuario. Se conservan la estructura móvil, el flujo de contraseñas y la configuración propia incluida en esa entrega.

## Instalar esta actualización

1. Guarda una copia de tu proyecto actual y extrae esta carpeta `iberdrola-a`.
2. En tu Supabase, abre **SQL Editor → New query**. Copia y ejecuta **todo** el archivo `supabase/13_avatares.sql`. Este script complementa la base existente: crea el depósito privado de fotos, sus políticas y la operación de desactivación de docentes. No borra estudiantes, cuentas ni registros académicos. Es repetible. No vuelvas a ejecutar los scripts iniciales sobre una base que ya funciona.
3. Conserva tus variables de entorno actuales en Vercel y tus archivos locales de configuración. Esta entrega no contiene contraseñas ni claves del proyecto.
4. Actualiza el código del repositorio conectado a Vercel y realiza un nuevo despliegue. Mantén la carpeta raíz y los comandos de compilación de tu proyecto existente.
5. Para comprobarlo localmente, desde `iberdrola-a` ejecuta `npm ci`, después `npm run typecheck`, `npm run test:web` y `npm run build`. Usa `npm run dev` para abrir la web.
6. Entra con una cuenta autorizada y revisa Inicio, Mi perfil, Resumen y las opciones actualizadas del menú.

El SQL y el despliegue **no se han ejecutado en tu Supabase o Vercel real** durante esta revisión. Las pruebas se realizaron con datos ficticios locales.

## Qué cambia

- Navegación institucional fija, enlaces animados y nombre «Nuestra Institución».
- Las tres escenas HTML entregadas se integran como ilustraciones animadas por desplazamiento en Inicio, Nuestra Institución y Vida escolar. Se adaptaron textos y contraste al colegio. El libro conserva su profundidad y giro. Hay un acceso para saltar cada escena y soporte para movimiento reducido.
- Se retiran el botón y el bloque de acceso redundantes solicitados en Inicio. El acceso principal sigue en la navegación.
- Más contenido editorial y fotografías; trayectoria ampliada usando el Word facilitado. Los logros que el documento atribuye a Iberdrola B se identifican como tales.
- Contactos institucionales: correo, WhatsApp (+591 74075453) y Facebook. Pie de página también en el login.
- Usuario en la esquina superior derecha, con el cierre de sesión a su izquierda y Mi perfil desplegable debajo; menú Mi perfil con ratón o toque. Se retiran las rutas del encabezado derecho.
- Botón Generar PDF del resumen al principio del panel.
- Usuarios: crear, buscar, editar y desactivar. Vinculación familiar: registrar tutor, buscar tutor, editar ficha y desvincular hijo con búsqueda y confirmación.
- Docentes: desactivar ficha y acceso preservando asignaciones y datos académicos. Una reactivación posterior se gestiona desde Editar ficha y Editar usuarios; ambas activaciones deben revisarse.
- Se retira la eliminación de asistencia y calificaciones del menú y sus páginas de eliminación redirigen a la consulta. Se conservan las correcciones mediante Editar. La gestión de actividades de evaluación sin notas mantiene su lógica original.
- Registro de estudiantes, asignaturas, horarios e informes conservan sus operaciones.

## Foto y perfil

En el panel, pasa el cursor o toca tu nombre → **Mi perfil**. Selecciona una foto JPG, PNG o WebP de hasta 8 MB y pulsa **Guardar mi perfil**. La web recorta y comprime la imagen a JPEG de 384 × 384 antes de guardarla. El depósito es privado y cada cuenta solo puede leer o reemplazar su propia foto.

Las cuentas nuevas muestran sus iniciales hasta que su titular sube una foto. El perfil permite editar teléfono y dirección personales en los metadatos de la cuenta; estos datos no reemplazan la ficha oficial administrada por Secretaría. No permite cambiar nombre, CI, correo de acceso, rol ni datos académicos. Los permisos nunca se calculan a partir de estos metadatos personales.

## PDF y celular

En el navegador, **Generar PDF del resumen** abre la impresión: selecciona **Guardar como PDF**. Se ocultan la navegación y el pie de página. En la app compatible, utiliza el puente de exportación PDF que ya incluye el proyecto; se exportan indicadores y los cinco registros recientes de asistencia, calificaciones y horarios que aparecen en el resumen.

La APK que abre la dirección web actualizada recibe estos cambios al cargar de nuevo la página. No se cambió la configuración nativa, el identificador, el icono ni la firma de Android. Esta entrega es código fuente; no incluye una nueva APK compilada.

## Comprobaciones

- Tipos de TypeScript en web y móvil.
- Pruebas web de navegación, cuentas, validaciones y perfil.
- Pruebas PostgreSQL locales de permisos, desactivación sin borrado y aislamiento de avatares.
- Compilación web de producción y revisión ESLint.
- Navegación real con datos ficticios en navegador de escritorio y formato celular: escenas, menú fijo, login, resumen, perfil, vinculación familiar y exportación móvil.

No se enviaron invitaciones reales ni se modificaron usuarios del colegio. La subida de fotografías requiere instalar el SQL indicado y probar la conexión de Storage en tu proyecto real.


## Corrección visual del menú y encabezado

Las acciones Crear, Buscar, Editar y Desactivar usuarios aparecen directamente dentro de Gestión de usuarios. Vinculación familiar mantiene su propio desplegable. Se eliminó el nivel repetido «Gestionar usuarios».

Se simplificó el pie de página: contiene identidad institucional, ubicación y contactos; se retiraron el directorio de páginas, los enlaces de acceso/recuperación y el texto de roles. La paleta azul profundo, azul claro y turquesa une la navegación, las escenas y el pie.

Si ya ejecutaste `13_avatares.sql` en la entrega anterior, esta corrección visual no requiere otro cambio en Supabase: actualiza el código y vuelve a desplegar.

## Tema interior y animaciones

El panel usa una paleta unificada azul, celeste y turquesa en resumen, menú, formularios, búsquedas, filtros y tablas. Los menús animan apertura y cierre; los enlaces cerrados quedan fuera de la navegación por teclado. Los botones, controles y filas tienen respuestas visuales suaves al pasar el cursor, enfocar o pulsar. Se respeta la preferencia de movimiento reducido y los estilos de impresión.

Esta actualización solo cambia la presentación y el comportamiento visual. No requiere SQL adicional, cambios de permisos ni una nueva APK si tu app abre el mismo sitio web. Publica el código actualizado en Vercel. Los estilos internos están organizados en `apps/web/src/app/workspace-theme.css`.
