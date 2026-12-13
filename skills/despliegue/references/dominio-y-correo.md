<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Dominio y correo

## El dominio

1. La persona compra el dominio con su cuenta (Claude no compra nada).
2. En el panel del proveedor donde vive la app (Vercel, Railway…), agrega el dominio. El proveedor dice qué registros
   DNS (las «direcciones» que apuntan el dominio a la app) poner.
3. Copia esos valores **del panel**, tal cual, al lugar donde se administra el DNS. Nunca de memoria ni de un
   ejemplo: cambian por cuenta y por proveedor.
4. Espera a que propague (minutos u horas) y comprueba que abre con candado (HTTPS). El certificado lo emite el
   proveedor solo; si no aparece, revisa el panel antes de tocar nada.
5. Anota en `registro.md` qué registros se pusieron y dónde.

## El correo que manda tu app

Si la app manda correos (bienvenida, recuperar contraseña), el servicio de correo pide tres tipos de registros:

| Registro | Para qué |
|---|---|
| SPF | Dice qué servidores pueden mandar correo con tu dominio. |
| DKIM | Firma cada correo para que no lo alteren en el camino. |
| DMARC | Dice qué hacer con lo que no pasa las dos anteriores. |

- Los valores de SPF y DKIM se copian del panel del servicio de correo.
- DMARC empieza en **solo observar** (`p=none`) unas semanas, con un correo para recibir reportes. Cuando los reportes
  estén limpios, la persona decide subir a `quarantine` y después a `reject`.
- Manda un correo de prueba a una cuenta propia y revisa que no caiga en spam.

## Lo que no se hace

- No se cambian los servidores de nombres (DNS) de un dominio que ya tiene correo funcionando sin revisar primero qué
  registros existen: se puede romper el correo de la persona.
- No se pone el dominio de la original ni nada que se le parezca (lo revisa el barrido de `marca-propia`).
