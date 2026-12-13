<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Conectores y llaves

Un conector (servidor MCP: un programa que le da a Claude herramientas para leer o hacer cosas en otro servicio) es
opcional. El agente funciona sin ninguno: los datos entran porque la persona los pega o exporta.

## Cómo entran los datos (en este orden de preferencia)
1. **Lo pega o exporta la persona** (un CSV, una captura, un texto). Gratis, sin llaves. Recomiéndalo para el primer
   agente.
2. **Un conector que ella conecta** con su cuenta (MCP). Cómodo para leer métricas cada semana.
3. **Una API oficial con su propia llave.** Solo si el conector no existe.

Nunca: scraping (un robot que abre la página y copia datos). Ni de réplicas ni de ningún otro sitio.

## Los conectores de réplicas
Todos oficiales y todos opcionales. Recomendación del primer día: **ninguno**. Se ofrecen cuando la persona llega a
la skill `backend` (Supabase, cobros) o a `despliegue` (Vercel, Railway). URLs revisadas en la documentación oficial
de cada servicio el 2026-12-12; si una cambió, manda la página oficial.

| Conector | Qué lee o hace | ¿Escribe? | Tipo y dirección (`.mcp.json`) | Variable | Dónde sale el acceso |
|---|---|---|---|---|---|
| Supabase | tablas, migraciones, registros de error, consejos de seguridad, documentación | Por defecto no: va con `read_only=true`. Sin esa marca, aplicar migraciones o SQL que escribe pide «sí» | `http` · `https://mcp.supabase.com/mcp?project_ref=<ref>&read_only=true` | ninguna (inicio de sesión en el navegador con `/mcp`) | supabase.com/docs/guides/getting-started/mcp |
| Vercel | proyectos, despliegues, registros, analítica web | Sí (desplegar, dominios, variables): pide «sí» | `http` · `https://mcp.vercel.com` | ninguna (inicio de sesión) | vercel.com/docs/agent-resources/vercel-mcp |
| Railway | servicios, bases, registros, métricas | Sí (desplegar, reiniciar, crear, borrar): pide «sí» | `http` · `https://mcp.railway.com`; o `stdio` · `railway mcp` con su CLI ya iniciada | ninguna | docs.railway.com/ai/mcp-server |
| Stripe | cuenta, productos, precios, documentación | Sí (crear cobros o mover dinero): pide «sí». Siempre en el entorno de pruebas (sandbox) | `http` · `https://mcp.stripe.com` | ninguna (inicio de sesión; al autorizar, elige solo el entorno de pruebas) | docs.stripe.com/mcp |
| Mercado Pago | documentación, calidad de la integración, avisos de pago, pedidos de prueba | Sí (guardar avisos, crear aplicaciones o usuarios de prueba, simular pedidos): pide «sí». Pedir credenciales por el conector está **negado** por la guardia | `http` · `https://mcp.mercadopago.com/mcp` | ninguna (inicio de sesión con `/mcp`) | mercadopago.com.mx/developers/es/docs/mcp-server |

Así se ve en `respuestas.json` el caso más común (Supabase en solo lectura, cuando ya hay proyecto):
```json
{
  "mcpServers": {
    "supabase": {
      "type": "http",
      "url": "https://mcp.supabase.com/mcp?project_ref=<ref>&read_only=true"
    }
  }
}
```

Notas:
- `<ref>` de Supabase es el identificador del proyecto (sale en la dirección de su panel; no es secreto) y se escribe
  tal cual. Si todavía no hay proyecto, se instala sin `project_ref` y la skill `backend` lo fija después.
- Los cinco entran con inicio de sesión en el navegador (`/mcp` dentro de Claude Code): ninguna llave pasa por el chat
  ni por un archivo. Si la persona prefiere una llave (corridas sin navegador), es su decisión y va como
  `${VARIABLE}`; avísale que Claude Code toma esas variables del entorno de la terminal, no solo del `.env`.
- Costos: `s/d` y el enlace a la página de precios de cada servicio. No escribas ningún precio sin fuente y fecha.
- Railway: el paquete viejo por `npx` está retirado; usa la dirección `http` o su CLI.
- No se ofrece ningún conector de navegador. Las pruebas usan el Playwright del propio proyecto contra `localhost`.
- Las reseñas y las fichas de tienda de la original **no** entran por conector: la persona las pega o las exporta.

## Cómo se escribe en `respuestas.json`
La clave `mcpServers` va igual que en `.mcp.json`. Reglas que el instalador comprueba por código:
- Cada servidor con `"type"` explícito: `"http"`, `"sse"` o `"stdio"`.
- `http`/`sse` con `"url"` que empieza con `https://`. `stdio` con `"command"`.
- Todo valor en `env` y `headers` lleva `${VARIABLE}`, nunca la llave escrita.
- Si algo en las respuestas parece una llave real, el instalador se niega.

```json
{
  "mcpServers": {
    "ejemplo-http": {
      "type": "http",
      "url": "https://mcp.ejemplo.com/mcp",
      "headers": { "Authorization": "Bearer ${EJEMPLO_API_KEY}" }
    },
    "ejemplo-local": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "paquete-oficial-del-servicio"],
      "env": { "EJEMPLO_TOKEN": "${EJEMPLO_TOKEN}" }
    }
  }
}
```
El instalador agrega a `env.example` cada variable que encuentra (vacía y comentada). La persona copia `env.example`
como `.env` y pone sus llaves ella misma, fuera del chat.

## Lo que dices al ofrecer un conector
- Qué va a poder leer o hacer el agente, en una línea.
- Si puede escribir (publicar, mandar), que eso siempre espera su «sí» y la guardia lo frena si no.
- Cuánto cuesta, solo si lo sabes con fuente y fecha; si no, `s/d` (sin dato) y dónde consultarlo.
- Dónde saca la llave (página oficial) y que la pone en `.env`, nunca en el chat.

## Si la persona pega una llave en el chat
No la repitas. Dile que la cambie en su servicio hoy mismo, que la nueva va solo en `.env`, y sigue sin usarla.
