---
paths:
  - "«CARPETA_APP»/**"
---

# Reglas para el código del clon

Se cargan cuando tocas el código de la app (las carpetas de `paths:` arriba). Si el código se muda, cambia `paths:`.

## Marca propia
- Solo tokens de diseño (`trabajo/expediente/diseno/tokens.css`): ningún color, tamaño ni espacio suelto.
- Textos propios en la voz de `memoria/voz.md`. Ninguna frase tomada de «APP_ORIGINAL».
- Ni el nombre «APP_ORIGINAL» ni su dominio «DOMINIO_ORIGINAL» aparecen en el código, en nombres de archivo ni en
  comentarios. El barrido de la skill marca-propia lo comprueba.

## Cada pantalla
- Con sus estados: vacío, cargando, pocos datos, muchos datos, error, sin permiso y sin conexión.
- Revisada a 375 px (celular) y a 1280 px (computadora).
- Un commit por pantalla cerrada, con su id (`P-03`) en el mensaje.

## Seguridad
- Las llaves van solo en `«CARPETA_APP»/.env`, que no entra a git. En el código, solo el nombre de la variable.
- Los pagos van en modo prueba hasta el «sí» del despliegue.
- Las pruebas apuntan solo a `localhost`. Nunca a «APP_ORIGINAL» ni a un servidor en la nube.
