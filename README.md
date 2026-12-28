# AI Pets - Sistema Interno de Gestión Veterinaria (Producción)

Aplicación **Angular 20** conectada a **Supabase (PostgreSQL 17 + Auth OTP 6 dígitos + RLS + Storage)** y lista para desplegar en **Cloudflare Pages**.

## Arquitectura conectada
- **Base de datos Supabase**: proyecto `tklidfhmhdhntsfvhdie` (`aipets-tienda`).
  - Catálogos compartidos con la tienda pública (sin romperlos): `productos` (con columnas `marca` y `fecha_vencimiento`), `servicios_veterinaria`, `servicios_cirugias`, `solicitudes_servicios`, `perfiles` y bucket de Storage `productos`.
  - Modelo interno 3FN completo con **RLS habilitado en las 50 tablas** y políticas por rol (`admin`, `counter`, `vendedor`, `medico`, `grooming`, `chofer`).
  - Nuevas tablas añadidas: `distrito`, `sala_espera`, `recordatorio`, `caja_movimiento`, `institucion_convenio`, `vehiculo`, `sesion_personal`, `sugerencia_reclamo`, `calificacion_movilidad`, `ventas_registro`.
- **Autenticación y roles**:
  - Solo autenticación real con **Supabase Auth** (sin credenciales hardcodeadas ni accesos demo).
  - **OTP de 6 dígitos** (`signInWithOtp` / `verifyOtp`) y opción de **Correo + Contraseña + OTP 2FA**.
  - El correo de desarrollador `jazminarone25@gmail.com` se promueve automáticamente a `admin` al confirmar su correo vía OTP, permitiéndole alternar la vista entre todos los roles (`admin`, `counter`, `medico`, `grooming`, `chofer`) manteniendo su sesión real segura.

## Despliegue en Cloudflare Pages
1. Sube este proyecto a un repositorio de **GitHub** (o usa `npx wrangler deploy`).
2. En **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
   - **Framework preset**: `Angular`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist/ai_pets_fr/browser`
   - **Node version** (Variable de entorno): `NODE_VERSION = 22`
3. Los archivos de enrutamiento SPA y seguridad ya están incluidos:
   - [public/_redirects](public/_redirects) (`/* /index.html 200`)
   - [public/_headers](public/_headers) (cabeceras de seguridad + caché)
   - [wrangler.jsonc](wrangler.jsonc) (para despliegue con Wrangler Static Assets)

## Configuración final en Supabase Dashboard (1 minuto)
1. **Authentication → Emails → Templates → Magic Link / One-Time Password**: asegúrate de que la plantilla incluya `{{ .Token }}` y que **Authentication → Providers → Email → OTP length** sea **`6`** (por defecto es 6).
2. **Authentication → URL Configuration**: agrega tu dominio de Cloudflare Pages (`https://<tu-proyecto>.pages.dev/**`) en **Redirect URLs** y como **Site URL**.
3. **Authentication → Security / Passwords**: activa **Leaked Password Protection** (HaveIBeenPwned).
4. **Primer ingreso de `jazminarone25@gmail.com`**: entra al sistema en modo **Código OTP (6 dígitos)**, ingresa `jazminarone25@gmail.com`, escribe el código que llega a tu correo y entrarás automáticamente como `admin` con acceso a todos los roles.

## Desarrollo local
```bash
npm install
npm start
```
Compilar para producción:
```bash
npm run build
```
