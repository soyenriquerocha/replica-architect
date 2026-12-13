<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Precios con evidencia

## 1. Lo que cobran otras

| App | Plan | Precio | Moneda | URL | Consultada |
|---|---|---|---|---|---|
| Habitrek | Pro mensual | [FALTA: precio] | [FALTA] | https://habitrek.example/precios | [FALTA: fecha] |

- La original y hasta 3 alternativas.
- Cada precio con su URL de la página pública de precios y la fecha en que se leyó (con `WebFetch`, una página a la
  vez) o en que la persona la pegó.
- Si la página muestra otra moneda, anota la original y no conviertas de memoria: la persona pega el tipo de cambio
  del día con su fuente.
- Nunca se entra con cuenta ajena ni a páginas de pago para ver precios.

## 2. Lo que dice la gente del precio

Copia de `oportunidad` los temas `precio`, `cobros` e `idioma-y-region` con su peso, número de reseñas y una cita
con enlace cada uno. Esos conteos salen del script; no se redondean ni se inflan.

## 3. La propuesta

- **Dos planes al empezar:** uno de entrada (gratis o muy barato, con límite claro) y uno de pago con la mejora de
  la tarjeta de ventaja. Un tercer plan se agrega cuando haya datos de quién paga y por qué.
- En la moneda de la persona, con precio redondo y local (por ejemplo terminación en 9 o en 0, según se use en su
  país).
- Formas de pago locales si aplican (Mercado Pago, tarjetas locales) y si hace falta factura, dilo.
- Una línea: «este precio resuelve la queja X» (por ejemplo «solo en dólares» o «cobro sin avisar»).
- Los productos de cobro se crean después, con «sí» y en modo prueba (skill `backend`).

## 4. Lo que no se escribe

- Promesas de ingresos o de «se paga solo».
- Precios ajenos sin fuente.
- Descuentos «por tiempo limitado» que no lo son.
