# Disco del Día

*Un día, un disco, una nueva historia.*

Widget para iPhone (con la app gratuita [Scriptable](https://scriptable.app)) que cada día recomienda un álbum con una ficha editorial: por qué escucharlo, su contexto histórico, en qué fijarse y la recomendación del crítico.

## Qué hay en este repositorio

| Carpeta | Contenido |
|---|---|
| `catalogo/lote-*.json` | Las fichas de los discos, por lotes. Es lo que se edita a mano. |
| `catalogo/catalogo.json` | El catálogo completo que descarga el widget. Se genera, no se edita. |
| `motor/motor.js` | El algoritmo que elige el disco de cada día. |
| `herramientas/construir-catalogo.js` | Une y valida los lotes. |
| `pruebas/simular.js` | Simula días de recomendaciones y comprueba que no haya repeticiones. |
| `docs/CRITERIOS.md` | Criterios editoriales y de selección. |

## Comandos

```bash
node herramientas/construir-catalogo.js   # regenera catalogo/catalogo.json
node pruebas/simular.js                   # simula un mes de recomendaciones
```

## Estado

- Fase 1 (arquitectura): hecha.
- Fase 2 (diseño): hecha.
- Fase 3 (catálogo y algoritmo): primer lote de 32 discos.
- Fases 4 a 7 (Spotify, historial, instalación y pruebas): pendientes.
