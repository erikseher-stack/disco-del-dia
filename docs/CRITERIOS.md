# Criterios de Disco del Día

## Categorías

- **Imprescindible**: discos fundamentales para entender la historia de la música, de cualquier época, país o género.
- **Joya oculta**: discos de culto, infravalorados, de escenas poco conocidas o experimentales.
- **Actualidad**: discos publicados en los últimos meses y destacados por la crítica reciente. Cada uno cita las fuentes consultadas. Dejan de recomendarse como actualidad unos 13 meses después de su publicación.

## Cómo elige el algoritmo (motor/motor.js)

1. Nunca repite un disco: compara el identificador, el identificador de MusicBrainz cuando existe y una clave de artista y título normalizada, que ignora acentos, mayúsculas y etiquetas como «Remastered» o «Deluxe Edition».
2. Busca un reparto aproximado de 40 % imprescindibles, 40 % joyas ocultas y 20 % actualidad (sobre los últimos 30 días).
3. Penaliza repetir familia de género en los tres días anteriores, la misma región el día anterior, más de un disco anglosajón cada dos o tres días y la misma década seguida.
4. Añade un pequeño factor de azar estable: el mismo día da siempre el mismo disco, aunque el widget se actualice muchas veces.
5. «Otro disco» marca el de hoy como saltado (sigue contando como visto) y elige otro con las mismas reglas.

## Fichas

Cada ficha tiene: artista, título, año, género, familia de género, país, región, categoría, frase breve, «por qué merece la pena», contexto histórico, en qué fijarse, la recomendación del crítico y fuentes.

Reglas editoriales: tono cercano y divulgativo; nada de premios, ventas, posiciones en listas ni fechas que no se hayan comprobado; las fichas de actualidad se escriben solo con datos de las críticas y listas citadas.

## Verificación

- Actualidad: datos tomados de las fuentes enlazadas en cada ficha.
- Datos básicos (artista, título, año): el widget los contrastará con MusicBrainz al buscar la portada y avisará si el año no coincide.
