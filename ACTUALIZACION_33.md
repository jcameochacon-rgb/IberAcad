# IberAcad · Actualización 33

Base: actualización 32 (incluye la corrección de PaperSize de ExcelJS).

## Informes y reportes
- Director y Secretaría conservan las tres categorías y las 13 opciones.
- Docente: calificaciones por estudiante, materia y curso; editar y mostrar informes. Asistencia por materia y curso; editar y mostrar informes. No se muestran informes por docente ni informes generales. Se bloquean también sus rutas institucionales directas.
- El servidor verifica la ficha docente y restringe las asignaciones que devuelve y admite en las consultas y guardado. Los filtros de docente no aparecen en esas vistas. Los informes guardados son personales, y para docentes se ocultan los que dejaron de pertenecer a una asignación autorizada.
- Se retiraron las barras redundantes de categorías/opciones y los enlaces de navegación interna redundantes. El avance curricular, dificultades y logros queda disponible dentro de Estadísticas mediante una sección desplegable. Se mantienen las acciones sobre informes, la impresión, las exportaciones y las consultas familiares históricas de solo lectura (no pertenecen a los tres submenús institucionales).
- La asistencia continúa siendo general por curso y día, tal como se registraba antes, no una asistencia independiente por cada materia.

## Gestión de usuarios
Solo se retiró el botón Crear usuario de Buscar usuarios. El acceso desde la barra lateral sigue funcionando.

## Páginas públicas y autenticación
- Nuestra Institución, Inscripciones, Vida escolar, Trayectoria y Contacto y ubicación: título principal visible solo en la animación; se conserva un h1 accesible para lectores de pantalla. Se añadieron degradados, tarjetas con tonos azul y turquesa y animaciones progresivas al entrar en pantalla; respeta la preferencia de movimiento reducido.
- Recuperar contraseña, definir nueva contraseña y verificación del enlace por correo reutilizan el fondo automático del login, con su control de pausa. No se modifica el flujo de autenticación ni los enlaces de recuperación.
- No se modificó la portada de inicio ni las escenas HTML existentes, ni los demás módulos académicos.

## Instalación
1. En Supabase SQL Editor ejecutar `supabase/33_informes_docentes.sql`. Este script agrega políticas INSERT y UPDATE de informes propios de docentes, con validación de asignación y trimestre. No modifica registros académicos ni concede eliminación de informes a docentes. No se aplicó a la base remota desde este entorno.
2. Reemplazar los archivos conservando `.env.local` y `.git`.
3. Ejecutar `npm ci` si faltan dependencias y `npm run build` antes de subir a GitHub/Vercel.
4. Probar como Director, Secretaría y Docente. En docente, seleccionar una materia, curso y trimestre propios; guardar un informe, abrir Mostrar informes, editar sus parámetros. Probar que otro docente no pueda consultar ni actualizar ese informe. Verificar que no aparecen informes generales ni por docente, y que no se abren por URL directa.
5. Probar las cinco páginas públicas, el scroll y el enlace de recuperación de contraseña (sin cambiar las credenciales existentes salvo en una cuenta de prueba).

## Verificación local
- Análisis sintáctico de 187 archivos TypeScript/TSX sin errores.
- 65 combinaciones de rol, categoría y opción comprobadas con las funciones reales de autorización; pruebas del alcance docente y filtros. Comprobación de tipos aislada de los helpers.
- No se ejecutaron las pruebas de integración SQL ni la compilación completa de Next.js: faltan las dependencias del proyecto en el entorno. Validar en Supabase y Vercel antes de publicar.
