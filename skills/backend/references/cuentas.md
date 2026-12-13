<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Cuentas e inicio de sesión

Usa el servicio de cuentas del perfil (en `web-rapida` y `movil`, Supabase Auth). No escribas tu propio sistema de
contraseñas.

## Lo mínimo
| Pieza | Por qué | Cómo se prueba |
|---|---|---|
| Verificación de correo | evita cuentas con correos ajenos | crear cuenta y ver que no entra hasta confirmar |
| Recuperar contraseña | sin esto, la gente se va | pedir el enlace, cambiarla, entrar con la nueva |
| Sesión en cookie que el navegador no puede leer por código | un script colado no se roba la sesión | revisar en las herramientas del navegador que la cookie es «HttpOnly» |
| Una sola función de permisos | las reglas no se dispersan por todo el código | buscar en el código: todas las rutas la llaman |
| Permisos por fila en la base | aunque falle la pantalla, la base no entrega lo ajeno | con la cuenta B, pedir un hábito de la cuenta A cambiando el id en la dirección |
| Borrado real de la cuenta | lo piden las tiendas de apps y las leyes de datos | borrar y comprobar que no queda nada de esa persona |

## Entrar con otras cuentas (Google, Apple)
- Solo si la persona lo pide y crea ella las credenciales en la consola oficial de cada proveedor.
- Pide los permisos mínimos (correo y nombre). Algunas revisiones de proveedores tardan: pídelas temprano.

## La prueba de la segunda cuenta
1. Crea la cuenta A y dos hábitos.
2. Crea la cuenta B.
3. Con B, intenta ver, cambiar y borrar los hábitos de A (por la pantalla y cambiando el id en la dirección).
4. Todo debe fallar con «no tienes permiso», sin mostrar ni el nombre del hábito.

## Qué no hacer
- Guardar contraseñas tú mismo.
- Poner el correo o el id de la persona en la dirección de la página.
- Registrar en los logs el cuerpo completo de las peticiones de inicio de sesión.
