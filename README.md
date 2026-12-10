# Dresscode

Tu armario digital y vestidor personal, con estética de videojuego de vestir.
App web instalable (PWA) pensada para iPhone: funciona sin internet y guarda todo en el teléfono.

## Usarla

Abre la dirección publicada en Safari › Compartir › **Agregar a pantalla de inicio**.

## Programar

```bash
npm install
npm run dev     # app en http://localhost:5173
npm test        # pruebas automáticas
npm run build   # versión final en dist/
```

Cada cambio que se sube a `main` se publica solo en GitHub Pages (ver `.github/workflows/publicar.yml`).

## Licencia

Usa [@imgly/background-removal](https://github.com/imgly/background-removal-js) (AGPL-3.0) para quitar fondos,
así que este código también se comparte bajo **AGPL-3.0** (ver `LICENSE.md`).
