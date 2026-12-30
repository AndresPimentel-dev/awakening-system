# Project memory

## Product intent & audience

- App llamada **AWAKENING**: TanStack Start (SSR) sobre Vite + React, con funciones de servidor (asistente con Gemini, verificación de jugador, rutas de autenticación en servidor).
- Objetivo actual del usuario: publicar/desplegar en Bolt sin modificar funcionalidades.

## Brand personality & voice

- Usuario prefiere intervención mínima y respuestas directas, paso a paso, en español.

## Visual design & UX direction

- Sin detalles de diseño (colores, tipografía, layout) establecidos aún.

## Decisions, constraints & rationale

- Error "Could not find a build output directory to publish": la config de build solo generaba `dist/` al detectar variables de entorno internas del sandbox de publicación; en builds normales la salida iba a `.output/` (Nitro), que el publicador no reconoce.
- Solución aplicada en `vite.config.ts` (sin tocar dependencias ni funcionalidad): fijar en todos los builds el layout de publicación `dist/client` + `dist/server`, y activar modo SPA para que siempre se genere un HTML de entrada.
- Verificado: `vite build` con tipos en verde, `dist/` generado con `client/` y `server/`.
- Autenticación y funciones de servidor deben conservarse: la app no puede convertirse a sitio puramente estático sin romper funcionalidad.

## Open questions & assumptions

- Publicación aún pendiente de confirmar por el usuario (posible refresco del panel de Publish si el error persiste).
- URL final del sitio y audiencia/dominio del producto aún desconocidos.