# Actualización 32 · Corrección de compilación en Vercel

Base: actualización 31. Se corrige TS2322 en `apps/web/src/lib/grade-report-export.ts`.
ExcelJS 4.4.0 admite el código numérico 8 (A3), pero no lo declara en su enum `PaperSize`. La aserción localizada conserva A3 en informes compactos y el tamaño anterior en los demás. No se desactiva la comprobación de tipos ni se alteran las dependencias, SQL, animaciones o diseño.

Desde la raíz: `npm run typecheck --workspace @iberdrola/web`, luego `npm run build`. Si funcionan, subir el archivo corregido a la rama Principal.
