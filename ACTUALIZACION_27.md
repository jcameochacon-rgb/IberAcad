# Actualización 27 · Portada institucional pública

## Cambios realizados

### 1. Nueva página `Inscripciones`
- Se creó la ruta pública `/inscripciones`.
- Se movió a esa página la información orientada a padres de familia.
- Se añadió una presentación más visual con tarjetas, pasos, requisitos y acceso rápido a contacto e inicio de sesión.
- Se añadieron efectos visuales y sensación 3D mediante CSS, manteniendo la paleta del sistema.

### 2. Navbar pública actualizada
- Se añadió la opción **Inscripciones** en la barra de navegación pública.
- Este cambio también aplica al login y a las pantallas públicas que comparten `PublicNav`.

### 3. Títulos públicos unificados
- Se creó un encabezado visual común para las páginas públicas:
  - Nuestra Institución
  - Inscripciones
  - Vida escolar
  - Trayectoria
  - Contacto y ubicación
- El título principal ahora coincide con el nombre mostrado en la navbar.
- Se agregó una banda superior tipo “pill” inspirada en la referencia visual enviada.

### 4. Trayectoria
- Se ajustó el título de la página a **Trayectoria**.
- Se añadió una insignia visual superior con el texto **TRAYECTORIA**.

### 5. Continuidad visual debajo de escenas con scroll
- Se añadió un degradado inferior a las secciones con scroll/escena inmersiva para evitar cortes de color bruscos con el contenido siguiente.

### 6. Reorganización de la información para padres
- Se retiraron las secciones agregadas en:
  - `Nuestra Institución`
  - `Vida escolar`
  - `Contacto y ubicación`
- Esa información quedó centralizada en la nueva página `Inscripciones`.

## Archivos principales modificados
- `apps/web/src/components/public-nav.tsx`
- `apps/web/src/components/public-page-header.tsx`
- `apps/web/src/app/institucion/page.tsx`
- `apps/web/src/app/vida-escolar/page.tsx`
- `apps/web/src/app/trayectoria/page.tsx`
- `apps/web/src/app/contacto/page.tsx`
- `apps/web/src/app/inscripciones/page.tsx`
- `apps/web/src/app/globals.css`
