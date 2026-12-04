# IberAcad-Mari · Compilar APK Android

Base: el ZIP IberAcad-Mari proporcionado por el usuario. Se mantiene la app Expo existente, los módulos, el servidor y la base de datos. No se han modificado dependencias ni código web. Se añadió el icono institucional y la URL pública en los perfiles de EAS. El dominio https://iber-acad.vercel.app es el utilizado previamente; verifica que abra la versión actual en un celular antes de compilar.

## 1. Publica los cambios web

Si aún no están publicados, conserva la configuración de Vercel y las variables de entorno de la web. Desde la raíz del repositorio con Node >=22.12:

```bash
npm ci
npm run build
```

Sube los cambios a tu rama Principal en el repositorio existente (no inicialices un repositorio nuevo sobre uno existente). Comprueba que Vercel termine correctamente y abre https://iber-acad.vercel.app desde Android. No debes usar un dominio de preview, localhost ni una URL con /login. Si el dominio real cambió, modifica EXPO_PUBLIC_WEB_URL en apps/mobile/eas.json y apps/mobile/.env.example. No subas archivos .env ni claves al repositorio.

## 2. Prepara y compila la app

Desde la raíz del proyecto:

```bash
npm ci
npm run typecheck --workspace @iberdrola/mobile
cd apps/mobile
npx --yes eas-cli@latest whoami
```

Si no tienes sesión, ejecuta `npx --yes eas-cli@latest login`. Como el ZIP no incluye `extra.eas.projectId`, ejecuta `npx --yes eas-cli@latest init` y selecciona tu proyecto IberAcad existente, o crea uno si nunca lo has creado. Si ya tienes una instalación previa, usa la misma cuenta/proyecto y firma Android. No reemplaces la firma. Conserva el identificador real añadido por EAS en app.json.

```bash
npx --yes eas-cli@latest build --platform android --profile preview
```

El perfil preview ya solicita APK e incluye EXPO_PUBLIC_WEB_URL. Si EAS solicita configurar la firma por primera vez, permite generar un keystore; si ya existe una firma, reutilízala. EAS compila en la nube. Al terminar, descarga el APK desde el enlace que muestra EAS y compártelo con los usuarios autorizados. En Android, permite instalar desde esa fuente cuando el sistema lo solicite. No se necesita Expo Go ni una computadora encendida para usar el APK.

## 3. Prueba opcional con Expo Go

Desde apps/mobile, copia `.env.example` a `.env` y ejecuta `npm run start` (Expo Go debe ser compatible con SDK 58). La prueba con Expo Go requiere Metro en ejecución. El APK independiente no lo necesita.

## 4. Verificación en dispositivo

Prueba login/CAPTCHA, permisos de cada rol, navegación, recuperación de contraseña en el navegador y posterior login en la app, carga sin conexión y reintento, y descarga/compartición de PDF/Excel/Word. La app utiliza la web publicada mediante WebView, no es una app offline ni una reimplementación nativa. Si solo cambias la web y conservas el dominio y la compatibilidad del puente de exportaciones, no necesitas reconstruir el APK. Si cambias código móvil, icono, dependencias nativas o dominio, genera otro APK.

No se ha compilado ni firmado el APK en esta entrega: el entorno no tiene acceso de red a npm ni al dominio, y falta vincular la cuenta/proyecto Expo. No se han aplicado cambios a Supabase ni Vercel.
