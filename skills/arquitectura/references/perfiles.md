<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Perfiles de tecnología

Tres perfiles. Empieza por el más simple que aguante la tajada; se cambia cuando un dato real lo pide.

## `web-rapida` (el de arranque)
Next.js con TypeScript, Tailwind para estilos, Supabase para datos, cuentas y archivos, y Vercel para publicar.
- **Conviene cuando:** la tajada es web, los trabajos duran segundos y no hay procesos que corran solos por horas.
- **Cambiarlo cuando:** aparecen trabajos largos (procesar video, importar miles de filas), colas o tiempo real
  intenso.

## `web-con-servidor`
Lo mismo que `web-rapida` más un servicio propio y Postgres en Railway.
- **Conviene cuando:** hay trabajos largos, colas, tiempo real de verdad o un proceso que debe correr siempre.
- **Cambiarlo cuando:** el servicio propio casi no se usa; entonces vuelve a `web-rapida` y ahorra.

## `movil`
Expo (React Native) con Supabase; se publica con EAS (el servicio de Expo para armar y subir a las tiendas).
- **Conviene cuando:** la tajada vive en el celular (cámara, avisos en el teléfono, uso diario rápido).
- **Cambiarlo cuando:** la gente la usa más en la compu; una web instalable puede bastar.

## Las 8 decisiones
Llena una fila por decisión en `arquitectura.md`. Ejemplo con «Tilde» en `web-rapida`:

| Decisión | Elección | Porqué | Cuándo cambiarla |
|---|---|---|---|
| Pantallas | Next.js (App Router) | rutas por carpeta, una pantalla = una ruta | si pasa a ser solo móvil |
| Datos | Postgres en Supabase | permisos por fila incluidos | si un trabajo necesita su propio servidor |
| Cuentas | Supabase Auth con correo | verificación y recuperación ya hechas | si piden entrar con la cuenta de la escuela |
| Pagos | Mercado Pago (de la entrevista) | se paga como paga la gente en México | si vende fuera de LATAM, Stripe |
| Correo | proveedor transaccional con dominio propio | recordatorios que sí llegan | si muchos correos rebotan |
| Archivos | Supabase Storage | misma cuenta, mismos permisos | si se suben videos pesados |
| Tareas programadas | tareas con horario del proveedor de hosting | recordatorio diario | si son más de unas cuantas por minuto |
| Dónde vive | Vercel | vista previa por cada cambio | si se necesita un proceso que corra siempre |

La tabla es un ejemplo de criterio, no de precios ni promesas. Los precios van en `costos.md`
con su fuente y fecha.

## Proyecto que ya existe
Si la persona ya tiene código, lee `package.json`, la carpeta de migraciones y la configuración de despliegue. El
perfil es el que ya hay; solo propones un cambio si una función vital no se puede hacer con lo actual, y lo dices con
su costo.
