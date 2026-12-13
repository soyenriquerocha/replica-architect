<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Plan de subida

Se enseña antes de cada acción con efecto. Sin las cinco filas llenas (o con `[FALTA: …]` dicho), no se pide el «sí».

## Plantilla

```markdown
## Plan · vista previa de Tilde

| Qué | Detalle |
|---|---|
| Qué se sube | La carpeta clon/ en su versión actual (último cambio: <fecha y resumen>) |
| A dónde | Vercel, proyecto «tilde», vista previa (dirección temporal) |
| Con qué cuenta | La de la persona, ya iniciada en la terminal (Claude no inicia sesión) |
| Costo | [FALTA: plan del proveedor; revisa su página de precios oficial] |
| Cómo se deshace | Borrar esa vista previa desde el panel; producción no se toca |

Comando, con tu «sí»: `ARQ_SI=1 vercel deploy`
¿Lo subo?
```

## Comandos y «cómo deshacer» por proveedor

| Proveedor | Vista previa | Producción | Cómo deshacer |
|---|---|---|---|
| Vercel | `ARQ_SI=1 vercel deploy` | `ARQ_SI=1 vercel deploy --prod` | En el panel, «promover» el despliegue anterior a producción, o `ARQ_SI=1 vercel rollback`. |
| Railway | un entorno aparte (por ejemplo «vista-previa») y `ARQ_SI=1 railway up` en él | `ARQ_SI=1 railway up` en el entorno de producción | En el panel, volver a desplegar la versión anterior. |
| Supabase | un proyecto de pruebas aparte | `ARQ_SI=1 supabase db push` contra el proyecto de producción, solo migraciones revisadas | Una migración nueva que revierta la anterior; antes, respaldo encendido. |

- Antes de cada comando, revisa en la ayuda oficial del proveedor que siga siendo así; si cambió, se dice.
- `--prod`, `db push` y cualquier cambio de base de datos de producción llevan su propio plan y su propio «sí».
- Si un comando falla, no se reintenta en bucle: se enseña el error y se decide con la persona.

## El registro (`trabajo/expediente/despliegue/registro.md`)

Una entrada por subida:

```markdown
## 2026-12-12 18:40 · producción
- Qué: clon/ en <versión o commit>
- A dónde: https://tilde.example
- Cómo volver atrás: promover el despliegue anterior en el panel de Vercel
- Compuerta: pasa (ver la tabla anotada por antes-de-subir.mjs)
```
