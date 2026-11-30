<div align="center">
  <img src="assets/neboa-avatar.jpg" alt="NEBØA — circular vinyl-inspired violet emblem" width="154" height="154">

  # DJ Studio by NEBØA

  **RECORD. ANALYZE. PRACTICE. EVOLVE.**

  <p>The open-source, local-first performance coach for techno and tech house DJs.</p>

  [![MIT License](https://img.shields.io/badge/License-MIT-9b6dff)](LICENSE)
  [![CI](https://github.com/Neboamusic/neboa-dj-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/Neboamusic/neboa-dj-studio/actions/workflows/ci.yml)
  ![Version](https://img.shields.io/badge/Release-v0.9.0--beta.1-282336)
  ![Privacy](https://img.shields.io/badge/Audio-local%20only-262036)

  **[Analyze a recorded set](https://neboamusic.github.io/neboa-dj-studio/session-coach.html) · [Launch DJ Studio](https://neboamusic.github.io/neboa-dj-studio/) · [Download beta](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.9.0-beta.1) · [Meet NEBØA](https://neboamusic.github.io/neboa-dj-studio/artist.html)**
</div>

---

## Train your sound, not an algorithm's artistic score.

**NEBØA DJ Studio** is an independent, local-first DJ performance coach and preparation workstation, initially focused on **techno and tech house**. Analyze your recorded performance, discover moments worth listening to again, plan harmonic transitions, inspect USB libraries and prepare new loudness-matched audio copies without altering the originals.

Everything is processed on your own device. **No account, cloud audio uploads, subscription or telemetry.** The performance analysis and set-planning tools run in the browser; professional loudness normalization uses an optional local FFmpeg companion.

<div align="center">
  <a href="https://neboamusic.github.io/neboa-dj-studio/session-coach.html">
    <img src="docs/screenshots/v060/mentor-techno.jpg" alt="Actual techno mentor workspace showing measured synthetic session, selected peak-time context, concrete listening advice and practice plan." width="1200">
  </a>
  <p><sub>Session Coach / Genre Coach · Real screenshot of v0.6.0-beta.1 running its synthetic demo. Click to launch the app.</sub></p>
</div>

## Two musical profiles, one open coaching engine

| | Techno | Tech house |
|---|---|---|
| Practice focus | Tension, drive, texture, controlled layering, kick and rumble | Groove, pocket, percussion, bass handover and space for hooks |
| Editable BPM search preset | 130–160 | 118–138 |
| Starting phrase exercise | 32 bars | 16 bars |
| Context | Practice, warm-up, peak time, closing | Practice, warm-up, peak time, closing |

These ranges are **starting settings, not genre definitions**. The DJ chooses the genre, slot and goal; the software does not infer a genre from BPM or score creative decisions. The rules coach highlights measured review candidates, gives a style-specific exercise and a listening check, and adds a clearly labeled manual practice task.

<div align="center">
  <a href="docs/screenshots/v060/mentor-tech-house.jpg"><img src="docs/screenshots/v060/mentor-tech-house.jpg" alt="Tech house mentor with warm-up coaching, measured energy change, groove advice and waveform timeline" width="1000"></a>
  <p><sub>Tech house / warm-up · actual synthetic demonstration at approximately 128 BPM.</sub></p>
</div>

**[Coaching method and contributing rules](docs/COACHING-PROFILES.md) · [Synthetic benchmark](docs/BENCHMARKS.md) · [Open issues](https://github.com/Neboamusic/neboa-dj-studio/issues) · [Contribution guide](CONTRIBUTING.md)**

## Structure Lab — listen to finer changes

Review candidates on a two-second grid, compare the four seconds before and after, and rehearse with the original recording. Use conservative pulse proposals, user-confirmed playlist/history metadata, optional original LUFS/true peak, and an opt-in local-model task-ranking adapter. No automatic track identification or artistic score.

<a href="docs/screenshots/v090/structure-desktop.jpg"><img src="docs/screenshots/v090/structure-desktop.jpg" alt="Real generated-demo minute review with fine signal-change candidate, A/B action and measured evidence" width="1150"></a>

*Actual synthetic-demo capture; a change candidate is not an identified transition.*

**[Structure Lab](docs/STRUCTURE-LAB.md) · [Optional local model](docs/LOCAL-MENTOR.md) · [History import](docs/TRACK-MAP.md)**

## Retake Lab — close the practice loop

Record a take, analyze it, rehearse a change, record again and compare two manually aligned minutes. Retake Lab calculates differences only for compatible original measurement windows, explains unavailable data, and gives a listening check for the selected goal. Export the comparison locally; no artistic score, track recognition or automatic synchronization.

<a href="docs/screenshots/v080/retake-desktop.jpg"><img src="docs/screenshots/v080/retake-desktop.jpg" alt="Actual comparison of two generated one-minute WAVs, showing the measured −6.02 dB RMS difference and unknown BPM" width="1150"></a>

*Synthetic software validation; the comparison does not imply a musical improvement.*

**[Complete practice workflow](docs/RETAKE-LAB.md) · [Minute Coach](docs/MINUTE-COACH.md)**

## Minute Coach — a listening plan for every minute

Review each minute of your set, not just automatically flagged changes. The coach combines original 20-second measurements, timestamped observations, genre-aware advice and two manual exercises per minute, including minutes without flags. Select a minute, listen to it, prepare an A/B loop, mark it reviewed and export the complete local text report. For longer recordings, the FFmpeg CLI offers the same minute report.

<a href="docs/screenshots/v070/minute-coach-house.jpg"><img src="docs/screenshots/v070/minute-coach-house.jpg" alt="Real minute-by-minute tech house coaching workspace with two-minute synthetic demo, measured ranges, listening exercise and review status" width="1150"></a>

*Actual synthetic 128 BPM signal; declared tech house practice profile, not a real DJ performance.*

**[Minute Coach guide](docs/MINUTE-COACH.md) · [Open the app](https://neboamusic.github.io/neboa-dj-studio/session-coach.html#minuteSection)**

## Track Map — review your actual mix decisions

Mark the entries you checked by ear, or import a timestamped TSV. Link those declared track labels to measured master-audio windows without pretending the app recognizes tracks. The inspector separates original track BPM/Camelot metadata from measured changes around the marker, suggests a genre-specific practice exercise, and prepares an A/B listening range. Save the private map separately from the standard analysis report and model brief.

<a href="docs/screenshots/v061/track-map-desktop.jpg"><img src="docs/screenshots/v061/track-map-desktop.jpg" alt="Actual track map with two fictional declared entries and measured before/after windows in the transition inspector" width="1000"></a>

*Actual synthetic demo with fictional track labels; no track recognition or copyrighted recordings.*

**[Track Map guide and privacy](docs/TRACK-MAP.md) · [Fictional 80-second demo map](examples/fictional-session-map.tsv)**

## Six tools. One workflow.

| Tool | What it does | Why use it |
| --- | --- | --- |
| **[Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html)** | Measures recorded audio, estimated tempo, pulse regularity, energy, low-band balance and sample peaks. | Review every minute with genre-aware coaching, annotate track entries, prepare A/B practice ranges and compare recordings. |
| **Library & Set Planner** | Imports official Rekordbox XML, CSV/TSV or portable JSON; suggests Camelot/BPM/available-energy ordering. | Build a coherent set without surrendering the final musical decision. Undo or redo up to 30 ordering changes. |
| **Mix Coach & Cue Lab** | Reviews harmonic compatibility and tempo changes, reads exported cues and suggests practice ideas. | Prepare transitions, entry points and phrasing experiments before rehearsing. |
| **USB / PEN Inspector** | Inspects a manually selected folder, identifies library-file presence, compares audio names and reads supported ID3/FLAC tags. | Find missing tracks, ambiguous versions and metadata problems before a gig. No binary DJ database writes. |
| **Loudness Lab** | Optional Python + FFmpeg companion measures EBU R128 integrated LUFS and true peak; creates verified gain-only copies. | Prepare consistent track levels without hidden compression or overwriting source audio. |
| **Portable Reports** | Exports local CSV and JSON reports, session notes, cue ideas and normalization audit hashes. | Keep an auditable practice history and share only the information you choose. |

### Why Session Coach is different

Most set-planning tools start with track metadata. Session Coach starts with **what you actually recorded**. It presents measured signal changes as listening candidates rather than inventing a DJ score or claiming to detect every transition. Use it to compare a deliberate breakdown with an unintended energy drop, rehearse a bass exchange, or review the same passage again after changing your technique.

<div align="center">
  <a href="docs/screenshots/v060/mentor-mobile.jpg"><img src="docs/screenshots/v060/mentor-mobile.jpg" alt="Mobile mentor plan with genre, slot, goal and actionable exercise." width="300"></a>
  <a href="docs/screenshots/v060/timeline-mobile.jpg"><img src="docs/screenshots/v060/timeline-mobile.jpg" alt="Session Coach mobile timeline showing waveform, playback controls, energy and low-band curves, current window metrics and the review queue." width="300"></a>
  <p><sub>Responsive mobile interface · Real synthetic-demo screenshots, not mockups.</sub></p>
</div>

### Quick start — run locally

1. **Try the [live browser demo](https://neboamusic.github.io/neboa-dj-studio/)** for playlists, Mix Coach and read-only USB inspection, or **download the code** with GitHub's *Code → Download ZIP* and extract it. The hosted demo does **not** run the FFmpeg engine or upload music.
2. Open `index.html` in a browser. Try the **fictional sample playlist**; no music files are required.
3. Import an official Rekordbox XML export or your own CSV/TSV/JSON when you're ready. For a no-music trial, download the [fictional 140–145 BPM techno playlist](examples/fictional-hypnotic-techno.tsv) and import it directly. Use **Undo / Redo** in the session sidebar to reverse your last 30 rearrangements. The web UI works without a server.
4. **Optional real loudness normalization:** install Python 3.10+, FFmpeg and FFprobe, then in the project folder run:

   ```bash
   python3 normalizer.py preflight --output-dir ~/DJStudio-Normalized
   python3 normalizer.py serve --output-dir ~/DJStudio-Normalized
   ```

   Open <http://127.0.0.1:18766/>. The companion listens only on localhost, and creating an output copy still requires your explicit confirmation.

> **Beta disclaimer:** Interface and coaching text currently Spanish; English documentation and community contributions welcome. Not an official AlphaTheta, Pioneer DJ or Rekordbox product. Finding `exportLibrary.db` does not imply reading or validating OneLibrary internals. Official hardware export and real-device testing are still required.

## Session Coach — analyze your recorded DJ set

**[Open Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html)** · [Method, limitations and CLI](docs/SESSION-COACH.md)

**From recording to actionable rehearsal:**

1. **Load** your own mix or select the playable synthetic demo. Choose techno or tech house and edit the tempo search range if needed.
2. **Analyze** the actual recorded signal. The browser shows a peak envelope and 20-second measurements of RMS, estimated tempo, pulse regularity and low-band energy.
3. **Listen** to highlighted review intervals. Switch among energy/bass, tempo/pulse and RMS/peak views. Click the timeline, zoom up to 16×, scrub, or set any A/B practice range. Playback loops are approximate, not beat-quantized.
4. **Practice** with the rules-based mentor and Phrase Lab. Choose the set context and focus; follow the evidence-linked exercise or calculate an approximate 4/4 phrase interval from a manually verified downbeat. With the inspector, compare the measured change to what you intended musically, then save an observation or exercise and mark each listening candidate as reviewed. Filter pending/completed reviews.
5. **Compare** your locally exported JSON reports in similar musical contexts. Export a JSON report to resume review progress, or CSV for analysis windows, findings and practice notes. Reports contain measured envelopes, not the audio itself. Download an optional plain-text coaching brief for a model you run yourself; no model is called by the app.

**Limits:** 10 seconds to 45 minutes, up to 220 MiB in the browser. Longer recordings can be processed using the streaming Node + FFmpeg CLI, now with the same bounded waveform envelope as the browser. A mixed stereo master cannot establish deck phase, exact track boundaries, harmonic compatibility or crowd reaction. Review flags are hypotheses, and browser RMS/sample peaks are not LUFS/true peak. Tempo is withheld when 50 ms RMS modulation is insufficient; reports identify the DSP revision and warn when comparing old/new methods. The heuristic is not calibrated on real mixes. Chrome native WAV analysis is tested; Firefox 152 headless passes the review/playback workflow via CLI report import, but native decoding stalled on the test Mac. Cancel or wait for the timeout, generate a JSON report locally with the CLI, select the same recording and import it. Safari and expert validation with real DJ sets remain open.

**The artist behind the software:** **NEBØA is César López**, a Spain-based DJ and electronic music producer previously known as **Cesare il Galo**. His sound follows the darker, hypnotic and experimental edges of techno: purposeful transitions, industrial detail and slow-building tension. DJ Studio is his open-source contribution to DJs who want control of their music and tools. Read the [artist biography in Spanish and English](docs/ARTIST.md) or [meet NEBØA](https://neboamusic.github.io/neboa-dj-studio/artist.html). Professional contact: [info@csarlopez.com](mailto:info@csarlopez.com).

**Documentation:** [Structure Lab](docs/STRUCTURE-LAB.md) · [Local Mentor](docs/LOCAL-MENTOR.md) · [Retake Lab](docs/RETAKE-LAB.md) · [Minute Coach](docs/MINUTE-COACH.md) · [Track Map](docs/TRACK-MAP.md) · [Coaching profiles](docs/COACHING-PROFILES.md) · [Benchmarks](docs/BENCHMARKS.md) · [Session Coach guide](docs/SESSION-COACH.md) · [Design system](docs/SESSION-COACH-DESIGN.md) · [QA evidence](docs/QA-SESSION-COACH.md) · [Artist](docs/ARTIST.md) · [Architecture & privacy](docs/ARCHITECTURE.md) · [FAQ](docs/FAQ.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Roadmap](ROADMAP-PUBLIC-BETA.md) · [Changelog](CHANGELOG.md) · [MIT License](LICENSE)

---

## Guía en español

**Entrena tu sonido de techno y tech house.** Prepara tu set, graba tu sesión y convierte la escucha posterior en ejercicios concretos. DJ Studio reúne la preparación musical, el análisis de grabaciones y las herramientas de control de biblioteca en una estación de trabajo local. No puntúa tu creatividad ni pretende sustituir la escucha: identifica cambios medidos que pueden ayudarte a revisar tus decisiones.

**[Abrir Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html) · [Abrir DJ Studio](https://neboamusic.github.io/neboa-dj-studio/) · [Documentación técnica](docs/SESSION-COACH.md)**

La biblioteca, USB, Camelot y Mix Coach funcionan abriendo `index.html`, sin cuentas ni instalación. Para **normalizar audio de verdad** hace falta el complemento local `normalizer.py` (Python 3.10+, FFmpeg y FFprobe), sin servidor de Internet.

## Funciones disponibles

- **Structure Lab:** candidatos de cambio fino, pulso candidato, importación de listas, sonoridad original opcional y ruta WAV compatible. [Guía](docs/STRUCTURE-LAB.md).
- **Retake Lab:** compara dos minutos de tomas distintas, con selección manual, criterios de comparabilidad y exportación local. [Guía](docs/RETAKE-LAB.md).
- **Minute Coach:** revisión de cada minuto, con rangos de métricas, avisos con evidencia, dos ejercicios manuales por tramo, escucha acotada, seguimiento y exportación de informe en texto. [Guía](docs/MINUTE-COACH.md).
- **Track Map:** marca las entradas de pistas, importa TSV con tiempos, consulta metadatos declarados y ventanas medidas alrededor del relevo. Exportación privada separada. No detecta identidades ni escribe Rekordbox. [Guía](docs/TRACK-MAP.md).
- **Session Coach:** mentor por reglas para techno y tech house, según estilo declarado, momento del set y objetivo. Analiza una grabación real (no solo una playlist), revisa la curva de energía, tempo estimado, regularidad del pulso y cambios de graves o nivel; practica por intervalos y compara informes. [Abrir herramienta](https://neboamusic.github.io/neboa-dj-studio/session-coach.html). Los resultados son medidas e hipótesis, no una evaluación artística automática.

- **USB / PEN + Inspector ID3/FLAC**: conecta un pendrive y selecciona su carpeta raíz desde el navegador. Reconoce OneLibrary (`PIONEER/rekordbox/exportLibrary.db`), Device Library clásica (`export.pdb`), cuenta audios, compara tu sesión por nombres y avisa si faltan pistas, hay versiones distintas o archivos ambiguos. No lee ni escribe las bases binarias. Si el USB contiene un XML exportado de Rekordbox, puedes importarlo desde la propia pestaña USB; si no, crear una lista provisional a partir de nombres de audio, con BPM/key/cues desconocidos.
- Importar **Rekordbox XML** oficial, seleccionar playlists anidadas o abrir CSV/TSV (columnas `artist, title, bpm, key, energy`, también nombres en español) y JSON de la app. Incluye una [playlist ficticia de techno hipnótico (140–145 BPM)](examples/fictional-hypnotic-techno.tsv) y una [playlist ficticia de tech house](examples/fictional-tech-house.tsv) para probar el flujo sin música real.
- Conservar el orden, mover pistas individualmente, ordenar por tempo o recomendar una secuencia **Camelot + BPM + energía si está disponible**.
- Mix Coach: compatibilidad armónica, saltos de tempo y técnicas propuestas (siempre con necesidad de escucha).
- **Historial reversible:** deshacer y rehacer hasta 30 reordenaciones manuales o automáticas; importar otra playlist limpia el historial. No guarda ni escribe sesiones sin acción explícita del usuario.
- Cue Lab: leer Hot Cues y Memory Cues desde el XML, más **ideas por compases** cuando existan BPM y duración; no son cues verificados ni se importan a Rekordbox.
- Niveles: RMS/pico de muestra indicativos en navegador. **Normalizar:** medición profesional LUFS integrado EBU R128 y true peak mediante FFmpeg, propuesta de ganancia lineal limitada por pico −1,5 dBTP y salida verificada en FLAC 24-bit, WAV 24-bit o MP3 320 kbps. **Lotes:** medir hasta 20 pistas y crear copias nuevas únicamente después de confirmación explícita.
- Descargar CSV de orden, JSON portable de sesión y CSV de cues/ideas sin rutas del disco ni audio. Neutralización de fórmulas de Excel.

## Normalizar el volumen (beta 0.4.1)

**macOS:** abre `Iniciar Normalizador.command` desde la carpeta de la aplicación. Verifica su procedencia si macOS muestra una alerta de seguridad; no desactives las protecciones del sistema. El iniciador abre la aplicación con motor FFmpeg local y se detiene cuando cierras la terminal o pulsas Ctrl+C. En NEBØA guarda las copias nuevas en `~/NEBOA/exports/normalized`; en otra instalación Mac, en `~/Music/DJStudio-Normalized`.

**Windows / Linux / macOS por terminal:** desde la carpeta de la app, con Python 3.10+, FFmpeg y FFprobe en PATH, ejecuta `python3 normalizer.py serve` (en Windows, `py -3 normalizer.py serve`). Después abre `http://127.0.0.1:18766/`. El motor solo escucha en 127.0.0.1, nunca en la red pública. El navegador estático seguirá funcionando sin ese motor para biblioteca, USB y Mix Coach.

**Pista individual:** selecciona MP3/FLAC/WAV/AIFF/M4A/AAC (hasta 128 MiB en UI), pulsa **Medir LUFS y true peak**, elige objetivo −16, −14, −12, −11 (predeterminado), −10 o −9 LUFS y salida FLAC 24-bit, WAV 24-bit o MP3 320. Solo si pulsas **Crear copia normalizada** se genera el archivo. Se aplica ganancia lineal, **sin compresor/limitador oculto**, máxima subida de +6 dB y techo −1,5 dBTP con margen. Puede no alcanzar el objetivo exacto para evitar clipping. El motor vuelve a medir y verifica duración/picos; ante errores descarta el resultado. No sobrescribe ningún archivo preexistente.

**Lotes:** selecciona hasta **20 archivos por lote**, pulsa **Medir lote completo**, revisa resultados sin tocar originales, y después pulsa **Crear copias normalizadas del lote**. Es necesaria una confirmación. Se procesan secuencialmente; puedes detener el lote después de la pista actual. Si falta espacio se detiene y las copias ya verificadas permanecen disponibles. No se sustituyen pistas en Rekordbox ni se escriben datos OneLibrary.

**Preflight sin escrituras:** ejecuta `python3 normalizer.py preflight --output-dir ~/NEBOA/exports/normalized`. Te indicará si hay FFmpeg y reserva suficiente. El iniciador Mac aplica este diagnóstico antes de abrir el servidor; con poco espacio, no inicia procesamiento. La salida final siempre requiere además espacio para la nueva copia.

**Auditoría de lote CSV:** una vez medidas las pistas se habilita «Descargar auditoría CSV». Incluye LUFS y true peak inicial/final, ganancia, estado, formato, nombre y huellas SHA-256 de origen/copia. No incluye rutas absolutas. Escapa nombres susceptibles de activar fórmulas en Excel.

**Integridad:** el motor mide SHA-256 del audio elegido y lo compara antes y después de renderizar; si cambió, rechaza publicar una copia. La salida verificada recibe otra huella SHA-256. Estas huellas no autorizan escribir sobre OneLibrary ni prueban por sí solas la compatibilidad de un reproductor.

**CLI para un archivo grande:** `python3 normalizer.py analyze /ruta/pista.flac` (solo lectura) y `python3 normalizer.py render /ruta/pista.flac --target -11 --format flac --output-dir ~/NEBOA/exports/normalized` (copia nueva y verificación). La salida se limita al directorio personal; no permite escribir directamente en pendrives.

**Calidad y formatos:** FLAC/WAV no recuperan información perdida de un MP3, pero evitan una segunda compresión con pérdida. Exportar MP3 implica recodificación. La nueva copia omite metadatos y portadas heredadas, sin quitar nada del original. CDJ-3000X admite FLAC, WAV, MP3 y otros códecs según el manual oficial, pero para preparar playlists y cues en el USB debes importar la copia a Rekordbox y exportar OneLibrary por un software compatible.

**Privacidad y espacio:** para normalizar se envía expresamente el archivo seleccionado **solo por HTTP loopback 127.0.0.1 a un proceso local de tu mismo equipo**. Se guarda temporalmente bajo la carpeta privada del usuario, se elimina después de crear la copia o al detener el motor y no se transmite a Internet. Se reservan aproximadamente 1,1 GiB libres antes de iniciar una salida; el espacio real varía según formato. El Mac del proyecto necesita liberar espacio antes de ejecutar lotes grandes. No incluye ninguna canción original en el paquete.

## Cómo usarlo

1. Descomprime el ZIP y abre `index.html`.
2. Prueba «Biblioteca ficticia» o importa un XML oficial exportado por Rekordbox o CSV de otro software DJ.
3. **Para usar el pen:** conéctalo al Mac/PC, pulsa **«Seleccionar carpeta del pen»** (barra izquierda), elige su volumen raíz en la ventana del navegador y entra en **USB / PEN**. Revisa el formato reconocido, las pistas y su coincidencia con tu sesión. Si hay XML en el USB, puedes importarlo; si no, crea una lista provisional de nombres. El navegador necesita que concedas permiso de lectura a esa carpeta; no detecta unidades automáticamente sin un componente de escritorio. En la pestaña USB puedes pulsar **«Leer etiquetas de audios»** para inspeccionar hasta 300 pistas por lote. Extrae ID3v2.3/v2.4, ID3v1 y Vorbis Comments en FLAC (título, artista, álbum, BPM, key), si están disponibles. Puedes cancelar, reanudar y generar un **«Informe de calidad CSV»** con archivos de 0 bytes, posibles duplicados, urls en nombres y etiquetas incompletas. Cuando termine, pulsa otra vez **«Crear lista provisional»** para incorporar los metadatos reales, sin modificar el orden de una playlist que ya estés preparando.
4. Selecciona playlist. Reordena o usa «Proponer orden» y examina «Mix Coach». 
5. Selecciona una pista; en «Niveles» puedes elegir un audio o pulsar «Medir audio del pen seleccionado» cuando exista una coincidencia única por nombre. Si el navegador no puede leerlo o se ha expulsado el USB, la operación fallará sin escribir nada. Para evitar bloqueos, la creación de listas provisionales está limitada a 3.000 audios por carpeta y la propuesta automática armónica a 500 temas por playlist.
6. En «Exportar», descarga CSV, JSON o propuestas de cues.
7. Para pinchar en CDJ-3000X / XDJ-AZ, exporta realmente desde **Rekordbox u otra aplicación con soporte OneLibrary documentado** y expulsa el pen desde el sistema operativo. La webapp no escribe al USB.

Si un navegador restringe `file://`, los desarrolladores pueden iniciar un servidor local desde la carpeta con `python3 -m http.server 8765 --bind 127.0.0.1`. **El DJ final no necesita un servidor en el flujo habitual**.

## Privacidad y seguridad

Salvo el motor opcional de normalización que funciona en el ordenador del DJ, el procesamiento de biblioteca se ejecuta en memoria en el navegador. **El USB no se explora por sí solo**: al elegir una carpeta se enumeran nombres, tamaños y rutas relativas mediante el selector de archivos del navegador. Los MP3 no se abren hasta que tú solicitas una medición. La presencia de `exportLibrary.db` indica que existe un archivo OneLibrary, no que su contenido, listas ni cues sean íntegros. La coincidencia de canciones se basa en nombres de archivo o etiquetas leídas expresamente, nunca en hashes ni identificadores OneLibrary; una versión Extended diferente de Original se señala como posible variante, no como coincidencia confirmada. El tamaño máximo de un archivo de lista es 40 MB; para la medición indicativa de pistas individuales en Niveles el límite conservador es 40 MB porque Web Audio descomprime el archivo en memoria; Session Coach aplica sus propios límites (220 MiB y 45 minutos). Sin CDN, analíticas, cuentas, cookies ni almacenamiento de biblioteca en `localStorage`. Únicamente el companion opcional utiliza `fetch` contra el mismo origen `127.0.0.1:18766`, con token de sesión y sin CORS público. Las exportaciones voluntarias generan archivos locales; el JSON omite rutas absolutas. El usuario puede compartir datos musicales de su sesión si así lo decide. Para otras personas, un pen solo se escanea después de seleccionar manualmente su carpeta; ningún proceso permanente monitoriza unidades. En modo estático no se transmiten audios. El companion local recibe temporalmente el audio seleccionado dentro del propio ordenador; se borra la copia temporal tras finalizar o cerrar el servicio. Las copias normalizadas quedan solo en la carpeta de salida local.

La webapp **nunca** escribe `master.db`, bases privadas de otro software DJ, OneLibrary, etiquetas ID3 de originales, Hot Cues, tarjetas ni USB. El companion opcional **sí genera copias nuevas normalizadas**, solo por petición y sin sobrescribir los audios originales. Nunca contiene ni distribuye pistas protegidas o portadas de terceros.

Los valores desconocidos se muestran como desconocidos: no se inventa energía ni tonalidad. Los BPM y la tonalidad de etiquetas ID3/FLAC NO están comprobados por un análisis acústico. Si faltan, seguirán vacíos. El lector de etiquetas de esta beta no soporta aún contenedores M4A, WAV/AIFF y formatos con ID3 extendido, comprimido o desincronizado; esos archivos pueden seguir inventariándose por nombre. Las estimaciones Camelot, fraseo, RMS y Hot Cues necesitan revisión humana y controles de cabina.

## Compatibilidad oficial

AlphaTheta confirma que CDJ-3000X y XDJ-AZ usan OneLibrary, distinto de Device Library clásico. **La app solo prepara propuestas**, no declara un USB compatible hasta la exportación con software soportado y prueba en hardware.

- https://alphatheta.com/es/information/important-notice-for-customers-using-usb-devices-with-our-dj-equipment/
- https://rekordbox.com/es/support/usb-export/
- https://rekordbox.com/es/support/faq/onelibrary-7/

## Test para desarrolladores (Node opcional)

`node --check core.js`, `node --check normalizer-ui.js`, `node --check app.js`, `node --test tests/*.test.js` y `python3 -m unittest discover -s tests -p test_normalizer.py -v` (esta última requiere FFmpeg).

## Archivos

`index.html` interfaz · `styles.css` estilos · `core.js` motor musical · `usb.js` inventario y calidad del USB · `tags.js` lector ID3/FLAC · `app.js` interacción y Web Audio · `tests/*.test.js` regresión · `ROADMAP-PUBLIC-BETA.md` hoja de ruta.

**Estado: beta local distribuible, NO SaaS público ni release comercial.** Falta QA independiente multi-navegador, validación de importaciones con otros DJs, validación física de CDJ/XDJ y revisión del nombre comercial. El código se publica como open source con licencia MIT, pero el software sigue en beta y no está certificado para cabina. Autoría: NEBØA. No añadir música original al ZIP.
