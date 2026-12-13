<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Compilar y enviar a las tiendas

Solo si el perfil de la app es de celular (por ejemplo con Expo). Cada paso es una acción con efecto: plan, «sí» y
`ARQ_SI=1` delante.

## Antes

- `lanzamiento/ficha.json` pasa `ficha.mjs` (lo corre la compuerta si existe).
- La persona ya tiene sus cuentas de desarrollador. Cuotas: `s/d`, con los enlaces oficiales:
  - Apple Developer Program: https://developer.apple.com/programs/
  - Consola de Google Play: https://play.google.com/console/about/
- Iconos y capturas propios; ninguno de la original.
- Cuenta de demostración para quien revise, con datos de prueba.

## Compilar

```text
Plan · compilación de Tilde para iOS y Android
Qué: la app de clon/ en su versión actual
A dónde: los servidores de compilación de la herramienta del perfil (Expo EAS)
Con qué cuenta: la de la persona, ya iniciada
Costo: s/d (revisa el plan de la herramienta)
Cómo se deshace: no se publica nada; la compilación se puede borrar
Comando, con tu «sí»: ARQ_SI=1 eas build --platform all
```

## Enviar a revisión

```text
Comando, con tu «sí»: ARQ_SI=1 eas submit --platform ios   (y otro plan para android)
```

- Enviar a revisión no es publicar: la persona decide en cada consola cuándo sale.
- Si la tienda rechaza, se anota el motivo en `memoria/aprendizajes.md` y se corrige solo eso (ver
  `../lanzamiento/references/tiendas.md`).

## Después

Anota en `registro.md` la versión enviada, la fecha y el estado (en revisión, aprobada, rechazada).
