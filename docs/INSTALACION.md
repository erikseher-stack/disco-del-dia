# Instalar Disco del Día en el iPhone

Necesitas: iPhone con iOS 17 o posterior, la app Spotify y conexión a Internet.

## 1. Hacer público el repositorio (solo una vez)

El widget descarga el catálogo desde GitHub, y solo puede leerlo sin contraseña si el repositorio es público. Contiene únicamente las fichas de los discos: tu historial se queda en tu iPhone.

1. En Safari, abre https://github.com/erikseher-stack/disco-del-dia/settings e inicia sesión.
2. Baja hasta el final, a la zona roja «Danger Zone».
3. Pulsa «Change visibility» › «Change to public» y confirma.

## 2. Instalar Scriptable

Instala la app gratuita Scriptable desde la App Store: https://apps.apple.com/app/scriptable/id1405459188

## 3. Instalar el script con el instalador

1. Abre Scriptable y pulsa «+» (arriba a la derecha).
2. Pega el código de `scriptable/Instalar.js`.
3. Pulsa el botón ▶ (abajo a la derecha). Debe aparecer el aviso «Instalado».
4. Pulsa «Done» para salir. Verás un script nuevo llamado «Disco del Dia».

## 4. Probarlo dentro de la app

Toca «Disco del Dia» en Scriptable. Se abrirá la ficha del disco de hoy, con el vinilo girando.

## 5. Añadir el widget a la pantalla de inicio

1. Mantén pulsado un espacio vacío de la pantalla de inicio hasta que los iconos tiemblen.
2. Pulsa «Editar» (arriba a la izquierda) › «Añadir widget».
3. Busca «Scriptable», elige el tamaño grande y pulsa «Añadir widget».
4. Con los iconos aún temblando, toca el widget. En «Script» elige «Disco del Dia».
5. Toca fuera para terminar.

## 6. Añadir el widget a la pantalla de bloqueo

1. Bloquea el iPhone, enciende la pantalla y mantén pulsado el fondo.
2. Pulsa «Personalizar» › «Pantalla de bloqueo».
3. Toca la zona de widgets bajo la hora, elige Scriptable y el formato rectangular.
4. Toca el widget recién añadido y en «Script» elige «Disco del Dia».

## Cómo se comporta

- El disco cambia cada día, en la primera actualización del widget después de medianoche: iOS decide el momento exacto.
- Tocar «Escuchar en Spotify» abre el álbum. Tocar el resto del widget abre la ficha.
- En la ficha puedes marcar Escuchado y Favorito, pedir «Otro disco» y ver tu archivo.
- El historial se guarda en iCloud Drive › Scriptable › Disco del Dia.
