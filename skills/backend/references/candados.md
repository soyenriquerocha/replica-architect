<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Los siete candados

`candados.mjs` revisa la carpeta de la app. Nunca abre `.env`, `.env.local` ni ningún `.env.*` salvo `.env.example`:
los valores reales no pasan por Claude.

| # | Candado | Qué busca | Cómo se arregla |
|---|---|---|---|
| 1 | Secreto público | una variable con prefijo público (`NEXT_PUBLIC_`, `VITE_`, `EXPO_PUBLIC_`) cuyo nombre dice `SECRET`, `SERVICE_ROLE`, `PRIVATE`, `ACCESS_TOKEN` o `WEBHOOK` | quítale el prefijo y úsala solo en el servidor; si ya se publicó, cambia la llave en el panel del proveedor |
| 2 | Variable sin documentar | `process.env.X` o `import.meta.env.X` en el código que no está en `.env.example` | agrégala a `.env.example` con un comentario de dónde sale (sin valor) |
| 3 | Llave de servidor en el cliente | un archivo con `"use client"` o dentro de `components/` que nombra una llave secreta | mueve esa parte a una ruta o acción del servidor |
| 4 | Tabla sin seguridad por fila | en migraciones `.sql` (si la app usa Supabase), un `create table` sin su `enable row level security` | agrega la línea y una política por tabla; pruébalo con la segunda cuenta |
| 5 | Aviso sin firma | una ruta con `webhook` en el nombre, o `aviso` dentro de `api/`, que no comprueba ninguna firma | comprueba la firma con la clave del proveedor antes de leer el contenido |
| 6 | `.env` en git | `.gitignore` sin `.env`, o un `.env` que git ya sigue | agrega `.env*` y `!.env.example` al `.gitignore`; si ya estaba en git, sácalo y cambia esas llaves |
| 7 | Cobro de verdad | `.env.example` sin `PAGOS_MODO=prueba`, o con un valor con forma de llave real | deja solo los nombres y `PAGOS_MODO=prueba` |

## Un buen `.env.example`
```
# Supabase: Project Settings → API, en el panel de tu proyecto
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
# Solo servidor. Nunca con prefijo público.
SUPABASE_SERVICE_ROLE_KEY=
# Mercado Pago: credenciales de prueba de tu panel de desarrolladores
MERCADOPAGO_ACCESS_TOKEN=
MERCADOPAGO_FIRMA_AVISOS=
# prueba hasta el «sí» del despliegue
PAGOS_MODO=prueba
```

## Avisos y errores
- Los errores hacen salir con 1. Con `--estricto`, también los avisos (por ejemplo, «usa Supabase pero no encontré
  migraciones»).
- Si un candado te parece un falso positivo, dilo en el recibo con el motivo; no apagues la revisión.
