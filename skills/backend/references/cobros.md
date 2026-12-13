<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Cobros: Mercado Pago y Stripe

## Contenido
- [El flujo de siempre](#el-flujo-de-siempre)
- [Mercado Pago](#mercado-pago)
- [Stripe](#stripe)
- [Modo prueba](#modo-prueba)
- [La tabla de cobros](#la-tabla-de-cobros)

## El flujo de siempre
1. La persona toca «Hazte pro». Tu servidor crea la sesión de pago con la API oficial del proveedor y manda a la
   persona a **la página de pago del proveedor** (nunca un formulario propio de tarjeta).
2. Paga allá. El proveedor la regresa a tu página de «gracias». Esa página **no** cambia nada en la base: solo dice
   «estamos confirmando tu pago».
3. El proveedor manda un **aviso entrante** (webhook) a tu servidor. Tu servidor comprueba la firma, revisa si ese
   aviso ya se procesó, y solo entonces cambia el estado del cobro en la base.
4. Cancelar: un botón, un paso, y el estado cambia cuando llega el aviso de cancelación.

## Mercado Pago
- Entra a su documentación oficial para desarrolladores: https://www.mercadopago.com.mx/developers/es/docs (cambia el
  dominio por el de tu país).
- Las credenciales de prueba y las de producción son distintas y salen del panel de la persona. Ella las pega en
  `.env`.
- Los avisos traen una firma en la cabecera `x-signature`; se comprueba con la clave secreta de avisos que da el
  panel. Sin esa comprobación, el aviso no se cree.
- Para pagos con tarjeta de prueba y cuentas de prueba, sigue su sección de pruebas de integración en esa misma
  documentación.

## Stripe
- Documentación oficial: https://docs.stripe.com
- Página oficial de pruebas (tarjetas y casos de pago rechazado): https://docs.stripe.com/testing
- Los avisos traen la cabecera `Stripe-Signature`; se comprueban con la función oficial de su librería y el secreto
  del aviso que da el panel.
- Para gestionar la suscripción (cambiar tarjeta, cancelar), usa el portal del cliente que ofrece Stripe.

## Modo prueba
- `.env.example` lleva `PAGOS_MODO=prueba`. El código no usa llaves de producción mientras diga `prueba`.
- No escribas números de tarjeta en el código, en las pruebas ni en el chat: enlaza la página oficial de pruebas.
- Prueba al menos: un pago aprobado, uno rechazado, el mismo aviso llegando dos veces, y una cancelación.
- Pasar a producción es parte de `despliegue`, con «sí».

## La tabla de cobros
Ejemplo para `esquema.sql` (dinero en centavos y con moneda):
```sql
create table suscripciones (
  id uuid default gen_random_uuid() primary key,
  persona_id uuid not null references personas(id) on delete cascade,
  proveedor text not null check (proveedor in ('mercadopago', 'stripe')),
  referencia_proveedor text not null unique,
  estado text not null check (estado in ('pendiente', 'activa', 'rechazada', 'cancelada')),
  monto_centavos integer not null,
  moneda text not null,
  creado_en timestamptz not null default now()
);
create table avisos_procesados (
  id_aviso text primary key,
  proveedor text not null,
  creado_en timestamptz not null default now()
);
```
`avisos_procesados` es lo que hace que cada aviso se procese una sola vez: si el id ya está, se responde «ok» y no se
hace nada más.
