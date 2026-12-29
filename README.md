<p align="center">
  <img src="docs/images/starfall.webp" alt="Starfall · Escuadrón Aurora. Un caza de dos motores sobre el amanecer orbital." width="100%">
</p>

<p align="center">
  <strong>¿Esquivas la ráfaga o la atraviesas para devolver el fuego?</strong><br>
  Starfall es un arcade espacial con 15 sectores, 7 naves y un reto diario de 90 segundos.
</p>

<p align="center">
  <a href="https://github.com/ipcarlos/starfall/archive/refs/heads/main.zip"><img src="docs/images/descargar.svg" alt="Descargar juego en ZIP" width="204"></a>
  <a href="GUIA.md"><img src="docs/images/guia.svg" alt="Guía de vuelo" width="180"></a>
  <a href="ARTE.md"><img src="docs/images/arte.svg" alt="Arte del juego" width="110"></a>
</p>

<p align="center">
  Descomprime el ZIP y abre <code>Starfall.html</code> en tu navegador. Puedes jugar sin conexión.
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/aurora.webp">
    <img src="docs/images/rescate.webp" width="49%" alt="Rescate de Axel durante la primera oleada en Aurora">
  </picture>
  <img src="docs/images/medusa.webp" width="49%" alt="Medusa lanza una ráfaga en abanico sobre el sector Esmeralda">
</p>

### Primer vuelo

Vuela con `WASD`, las flechas o el ratón. En móvil, arrastra el dedo. La nave dispara sola.

- **Salto de fase** · Pulsa `Mayús` o `X` para capturar hasta 12 proyectiles y devolverlos como misiles.
- **Arsenal** · Cambia de arma con `1`, `2` y `3`. Cuando la nova esté cargada, pulsa `Espacio`.
- **Rescate** · Alcanza la señal verde antes de que se apague. El piloto te acompañará hasta el jefe.

### Desarrollo

Usa Node.js 22.13 o posterior para ejecutar el proyecto con TypeScript, Three.js y Vite.

```sh
npm ci
npm run dev
```

`npm test` ejecuta las pruebas de lógica. `npm run build` genera el juego completo en un solo HTML.
