# Actualización 26 · Información para padres (base 24)

Se descarta el rediseño de la actualización 25. Se parte directamente de IberAcad_actualizacion_24.zip. Solo se añaden secciones de contenido en las rutas existentes /institucion, /vida-escolar y /contacto, utilizando editorial-section, editorial-grid, eyebrow y los colores/clases de la versión 24. No hay cambios CSS, nuevas rutas, cambios de navegación, dependencias, SQL ni cambios al panel, login o móvil. La portada, las escenas 3D, el footer, la navbar y Trayectoria permanecen idénticos a la versión 24.

- Nuestra Institución: oferta educativa, horario, admisión, fechas/cupos, documentación orientativa, traslado, materiales y pasos para inscripción.
- Vida escolar: evaluación, asistencia, comunicación, seguridad, actividades y apoyo educativo; enlaces a contacto y acceso existente.
- Contacto y ubicación: preguntas frecuentes, orientación y enlaces internos a las secciones añadidas.

El contenido recupera la investigación de la actualización 25 sin su diseño: NCES (https://nces.ed.gov/learn/blog/why-do-parents-choose-schools-for-their-children), OCDE PISA 2022 (https://www.oecd.org/en/publications/pisa-2022-results-volume-ii_a97db61c-en/full-report/component-13.html). Los resultados internacionales no se presentan como datos locales. La orientación de inscripción no sustituye requisitos oficiales; Dirección debe confirmar fechas, plazas, documentos, niveles, horarios y servicios de 2027. No se promete matrícula en línea ni se inventan protocolos, costos o servicios.

Instalación: reemplazar el código público de la versión 25 con esta versión completa basada en 24; si se sobreescribe una carpeta de la versión 25, eliminar sus archivos exclusivos (ver lista en instrucciones de entrega). Conservar .env.local y .git. Ejecutar npm run build --workspace apps/web y comprobar las páginas existentes. No se requiere SQL.

Archivos exclusivos de 25 que debes retirar si instalaste esa versión (rutas relativas a la raíz del proyecto):
- `ACTUALIZACION_25.md`
- `apps/web/src/app/familias/page.tsx`
- `apps/web/src/app/inscripciones/page.tsx`
- `apps/web/src/components/school-public.css`
- `apps/web/src/components/school-public.tsx`
