# NEBOA HYBRID 909 V3.1 — LIVE / X1 MK1
## Cableado (sin cambios)
Audio 8 OUT B (3/4) -> XDJ-AZ CH4 LINE; Dell -> XDJ-AZ LINK.
USB: X1 y Audio8 al Dell. No entradas Audio8 para este modo.
La XDJ-AZ mezcla la pista y el groove del CH4. No procesa toda la mezcla.
No devolver MASTER ni BOOTH a un LINE de la misma XDJ-AZ.

## Arranque
1. Ejecuta ./launch.sh en Linux; empieza sin rutas fisicas.
2. Fader CH4 abajo, entrada LINE. ARM PADS B y confirmar. La salida arranca en silencio.
3. SYNC: recibir/ciclar deck de Pioneer. SHIFT+SYNC: reloj local. Sin LINK, usa TAP
   (pulsar BROWSE izquierdo) o gira ese encoder para ajustar BPM.
4. HOTCUE cambia de TECHNO a TECH HOUSE y viceversa. LED encendido = TECH HOUSE.
   BROWSE derecho: gira o pulsa para elegir uno de tres grooves del genero.
5. PLAY: inicia o pausa. Sin capas elegidas, activa clap, closed hat, open hat y low tom.
   Bombo y crash no se activan solos. Sube CH4 poco a poco.
6. FX2 inferior derecho: FILL. Se ejecuta un compas en la siguiente entrada de compas.
   Los cambios de instrumento entran al siguiente pulso; los de groove, al siguiente compas.
7. SHIFT+PLAY: corte de emergencia, borra capas y desconecta salida. Re-armar en pantalla.

## Zona superior
| Control | IZQUIERDA FX1 | DERECHA FX2 |
|---|---|---|
| ON | Clean | Breakdown |
| 1 boton | Echo | Roll |
| 2 boton | Noise | Crush |
| 3 boton | Spiral | Echo release |
| DRY/WET | Intensidad | Swing |
| 1 knob | Feedback | MID EQ |
| 2 knob | Space | HIGH EQ |
| 3 knob | LOW EQ | Volumen bateria |
| SHIFT + DRY/WET | Kick tune | Snare tone |
| SHIFT + 1 knob | Kick decay | Snare snap |
| SHIFT + 2 knob | Kick drive | Closed hat decay |
| SHIFT + 3 knob | Drum drive | Open hat decay |
| SHIFT + FX2 1/2 | - | Brake / Backspin |

## Zona inferior: instrumentos FIJOS, sin cambiar de modo
| Boton | IZQUIERDA | DERECHA |
|---|---|---|
| IN | Kick | Open hat |
| OUT | Snare | Low tom |
| CUE | Clap | High tom |
| CUP | Closed hat | Crash |
Tap: capa on/off. SHIFT+tap: golpe individual.
PLAY cualquiera: pausa/reanuda. SYNC cualquiera: LINK.
FX1/FX2 inferiores izq.: Echo/Space. FX1/FX2 inferiores der.: Gate/Fill.
LOOP encoder izq./der.: division; pulsar y mantener: Roll/Reverse roll.
Flechas BEAT: divisiones; LEDs de flechas indican direccion de captura de knob.
Si un knob no responde, gira hacia el LED de flecha hasta alcanzar el valor interno.
PLAY LEDs: marcha; SYNC LEDs: datos LINK recibidos, no prueba de fase perfecta.
HOTCUE LED: genero activo; LEDs de pads: capas aplicadas; FX2 derecho: fill pendiente/activo.
Editor 16 PASOS: 11 instrumentos, incl. metal/cowbell/clave; SOUND DESIGN: sintesis.

## Grooves
TECHNO: Hypnotic (espacio), Peak (energia), Industrial (percusion densa).
TECH HOUSE: Groove (sincopa), Shuffle (swing 24%), Minimal (huecos).
No cambia el BPM al cambiar de genero. Sigue el deck seleccionado si hay LINK.
Evita superponer kicks: activa el nuestro durante un break o si recortas el grave
de la pista con la XDJ-AZ. El X1 no controla los stems ni el kick de la Pioneer.
Para transiciones: sube CH4 -> groove -> noise/roll -> FILL -> release -> PLAY pausa.
Mantener la pista principal en la XDJ-AZ; la RMX es una capa de performance.

## Verificacion
Pruebas digitales de reloj, cambios a pulso/compas, fill, pickup, pausa, panic y
los 11 instrumentos realizadas en QA aislado. Aun falta prueba fisica V3.1 del X1,
LEDs, sonido y alineacion audible de LINK. No se afirma emulacion exacta RMX/TR-909.

## V3.2 / VOCES, ACID Y LOOPS (sin pantalla)
Todos usan el reloj musical del motor principal; funcionan incluso con DRUMS en pausa.
En el X1, mantiene pulsado SHIFT y usa los cuatro botones FX pequenos de la zona central:
| Control | Funcion |
|---|---|
| SHIFT + FX1 IZQUIERDO | Dispara la voz seleccionada (siguiente pulso) |
| SHIFT + FX2 IZQUIERDO | Acid ON/OFF (siguiente pulso) |
| SHIFT + FX1 DERECHO | Loop de percusion ON/OFF (siguiente pulso) |
| SHIFT + FX2 DERECHO | STOP EXTRAS (siguiente pulso, bateria sigue) |
| SHIFT + girar BROWSE derecho | Elegir una de las tres voces |
PLAY pausa/reanuda bateria. SHIFT+PLAY apaga absolutamente todo y desconecta salida.
Los LEDs de los FX pequenos, mientras SHIFT esta pulsado, muestran las capas extra.
La nota de acid y el nivel EXTRAS se configuran antes de la sesion.
Clips iniciales: Feel the rhythm, Move with the groove, Into the darkness (voz sintetica
original eSpeak NG); loop de shaker metalico original. El acid se sintetiza en directo,
inspirado en el estilo 303, no es una emulacion exacta. La pista de la Pioneer no se
descompone en stems. La salida sigue siendo OUT B -> CH4 LINE.
El loop de 1 compas se ajusta al tempo mediante cambio de velocidad (puede cambiar tono);
preferir percusion. El synth acid conserva la nota al cambiar el BPM.

## Preparacion previa
Abre las aplicaciones de preparacion por separado, con la salida de directo desarmada.
Giada: edita/dispara loops y samples; Bespoke: crea sonidos; Geonkick: percusiones.
Exporta WAV a tu carpeta de trabajo. Cierra HYBRID y ejecuta python3 clip_studio.py para importar.
Tres slots de voz (hasta 12 s) y un loop de 4 tiempos a BPM conocido. Conserva el
original, normaliza nivel y verifica SHA256; no modifica tu coleccion Rekordbox.
No hay sincronizacion simultanea de las tres aplicaciones externas en directo.
