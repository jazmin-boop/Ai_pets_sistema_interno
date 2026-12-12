# AI Pets - Sistema Interno de Gestión Veterinaria

Proyecto independiente del **Sistema Interno de Personal** (aislado de la web pública de ventas).

## Módulos incluidos
- **Acceso Personal + OTP (`personal-login`)**: Login exclusivo para personal, verificación OTP de 8 dígitos y accesos rápidos por rol.
- **Roles y Paneles (`/panel`)**:
  - **Admin**: Dashboard general, Recepción, Clientes, Mascotas, Caja, Servicios, Productos/Inventario/Proveedores, Personal (IP y sesiones), Grooming, Movilidad y Sugerencias.
  - **Counter**: Recepción, Sala de Espera, Sala de Baño, Calendario, Listado, Recordatorios, Clientes, Mascotas, Venta POS, Cuentas Activas, Comprobantes, Presupuestos, Cuadre de Caja, Entradas y Salidas, Servicios, Productos, Proveedores y Sugerencias.
  - **Médico**: Dashboard clínico, Agenda, Consulta HCE, Pacientes, Laboratorio, Instituciones y Sugerencias.
  - **Grooming**: Sala de Baños y Cortes, Fichas e Incidencias.
  - **Movilidad / Chofer**: Entregas, Ruta, Calendario y Observaciones.

## Base de datos (3FN - MySQL 8.0+)
- Script incluido en: `database/aipets_produccion_3fn.sql`
- Para abrir el diagrama ER en **MySQL Workbench**: `File > New Model > File > Import > Reverse Engineer MySQL Create Script...`

## Cómo ejecutar el sistema
```bash
npm install
npm start
```
Luego abre `http://localhost:4200/` (o `npm start -- --port 4201` si deseas correr la web de ventas al mismo tiempo en el puerto `4200`).
