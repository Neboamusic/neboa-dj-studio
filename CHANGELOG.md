# DJ Studio by NEBØA — Cambios

## v0.9.0-beta.1 · Structure Lab · 30 noviembre 2026

- Candidatos finos de cambio RMS/graves (rejilla 2 s, contexto de 8 s), propuesta conservadora de fase de pulso, consejos y A/B por minuto; abstención explícita.
- Importación de listas XML/TSV de Rekordbox con tiempos manuales; modo compatible WAV PCM 16-bit / 16 kHz; sonoridad original LUFS/LRA/dBTP mediante CLI opcional.
- Adaptador optativo Ollama que prioriza IDs de tareas existentes y plan JSON con huella verificable; sin descargas ni inferencia certificada con pesos reales.
- Pruebas sintéticas y flujo de reproducción/consulta sobre una grabación privada autorizada con SHA-256 intacto. Ningún audio o resultado privado publicado.

## v0.8.0-beta.1 · Retake Lab · 30 noviembre 2026

- Comparación de dos minutos seleccionados manualmente en informes de tomas distintas; abstención si método, origen, contexto, rango BPM o ventanas completas no coinciden.
- RMS combinado en potencia, medias de graves/tempo/pulso/cerca de escala y pico máximo; valores desconocidos no imputados. Consejo de escucha según objetivo y rango A/B de la toma actual.
- TXT local de comparación, guía E2E, capturas reales de desktop/móvil y prueba reproducible con dos WAV sintéticos de 60 s: −6,02 dB y archivos fuente intactos.

## v0.7.0-beta.1 · Minute Coach · 30 noviembre 2026

- Consejos por cada minuto (incluido el tramo parcial), rangos de métricas de las ventanas originales, avisos por categoría, interpretación direccional de RMS/graves/BPM/pulso y cobertura insuficiente.
- Doce ejercicios manuales por perfil techno/tech house; dos por minuto, rotación por objetivo, con contexto y criterio de escucha. Distinción entre aviso medido, cobertura y propuesta artística.
- Navegación paginada, salto al minuto del cursor, escucha que se pausa aproximadamente al final, rangos A/B y notas; revisión por minuto guardada en JSON.
- Informe completo TXT sin campos del mapa privado o notas, disponible en navegador y CLI con `--minute-report`. Capturas reales sintéticas, documentación y pruebas de informes de hasta 24 h. Sin cambiar el motor DSP.

## v0.6.1-beta.1 · Track Map · 30 noviembre 2026

- Mapa de entradas declaradas por el DJ (tiempo relativo, título, artista, BPM y clave Camelot opcionales); edición, importación TSV y JSON, marcadores de timeline y salto al cursor.
- Inspector de mezclas: ventanas completas de 20 s cercanas a la entrada, diferencias medidas RMS/graves/BPM si existen ambas, relación de metadatos declarados y ejercicio techno/tech house con rango A/B.
- Exportación privada separada: ni nombres de mapa ni audio se incorporan al informe estándar o al brief. Validación de límites, duplicados, esquema y duración; la duración no verifica identidad.
- Plantilla, demo ficticia, documentación y capturas reales; sin reconocimiento automático, cambios de DSP, nuevas dependencias ni escrituras Rekordbox.

## v0.6.0-beta.1 · Genre Coach · 30 noviembre 2026

- Especialización inicial en techno y tech house: presets BPM editables, cuatro contextos del set y cinco objetivos de práctica. No clasifica género desde audio.
- Mentor explicable: prioriza candidatos medidos pendientes, ejercicios diferenciados, verificación de escucha y una tarea manual de desarrollo artístico.
- Phrase Lab: rangos aproximados de 8/16/32/64 compases desde primer tiempo marcado por el DJ; no detección automática ni cuantización.
- Informe JSON con contexto y revisión de mentor; brief de texto para uso voluntario con un modelo local elegido por el DJ, sin llamadas a modelos ni datos personales de texto libre.
- CLI con perfiles, contexto y objetivos; benchmark reproducible de señales sintéticas, playlist ficticia tech house, documentación pública, formulario de feedback y backlog de colaboración.
- Capturas reales de los dos perfiles y móvil; se preservan privacidad, licencia MIT y umbrales DSP de 0.5.0-beta.5.

## v0.5.0-beta.5 · Tempo confidence · 30 noviembre 2026

- Corregido un falso positivo reproducible: tono continuo de 110 Hz aparecía como 150 BPM en ventanas consecutivas. Exigir modulación RMS (P90−P10 de bloques de 50 ms ≥1,5 dB) antes de estimar el pulso.
- La estimación se abstiene si falta modulación; esto puede incluir mezclas reales muy constantes. Sin afirmar precisión ni calibración artística.
- Informes con revisión DSP `pulse-modulation-v2`; compatibilidad con los JSON anteriores y aviso al comparar revisiones distintas.
- Regresión sobre diez tonos continuos, pulsos sintéticos con cambios de nivel y tempo, y archivo FFmpeg de 46 minutos: 138 ventanas, 1.725 bins de 1,6 s, BPM desconocido y fuente intacta.

## v0.5.0-beta.4 · Browser reliability · 30 noviembre 2026

- Decodificación mediante OfflineAudioContext cuando está disponible; no requiere abrir un dispositivo de salida.
- Cancelación inmediata de la espera de lectura, decodificación o Worker y límites explícitos; el navegador puede seguir gestionando internamente una decodificación nativa no cancelable. Si se bloquea, la interfaz indica el flujo CLI + JSON con el mismo audio.
- Prueba reproducible Firefox mediante WebDriver BiDi incorporado, sin geckodriver: demo, A/B, gráficos, revisión, CSV, diseño responsive y WAV + informe generado por FFmpeg verificados. La decodificación nativa quedó bloqueada o lenta en Firefox 152 headless; no se declara resuelta.
- Chrome: regresión real del WAV, cancelación de un decodificador simulado bloqueado y prueba acelerada del límite de espera.

## v0.5.0-beta.3 · Practice Lab · 30 noviembre 2026

- Envolvente de picos streaming en el motor común, con hasta 2.400 bins y resolución adaptativa; forma de onda también en grabaciones largas analizadas por CLI. Se elimina el segundo recorrido completo del PCM en el navegador.
- Bucles A/B manuales desde el cursor, independientes de avisos automáticos; marcadores visibles y saltos desde notas. Reproducción aproximada, no cuantizada al beat.
- Tres vistas de señal: energía/graves, tempo/pulso, nivel/picos. Tabla accesible ampliada.
- Progreso de revisión reversible, filtro por estado y paginación; JSON conserva revisiones y CSV exporta ventanas, avisos y notas con neutralización de fórmulas.
- Avisos de comparabilidad entre motores y orígenes, metadatos de producto y previsualización social con captura real. Se mantienen los umbrales y límites científicos de beta.2.

## v0.5.0-beta.2 · Session Coach / Performance Lab · 29 noviembre 2026

- Rediseño integral del flujo de análisis: estación de trabajo oscura, carga drag & drop, fuente compacta, timeline y avisos en paralelo, adaptación móvil y navegación por secciones.
- Forma de onda calculada del PCM real y guardada opcionalmente como picos en el JSON; para informes antiguos, envolvente RMS etiquetada. Zoom, cursor, reproductor, volumen, saltos, loop de un intervalo y atajos de teclado.
- Inspector, filtros, lectura de ventana y notas de práctica; demo sintética reproducible, nunca automática.
- Motor DSP y umbrales preservados; sin bibliotecas externas, CDN, telemetría ni nuevas dependencias.

## v0.5.0-beta.1 · Session Coach · 29 noviembre 2026

- Analizador DSP local de sesiones grabadas: ventanas de 20 s, energía RMS, balance, proporción de graves, BPM y regularidad estimados.
- Escucha dirigida por intervalos, diario de práctica, exportación/importación JSON, comparación de sesiones y demo sintética.
- CLI streaming Node + FFmpeg para grabaciones largas; sin copias de audio ni dependencias JavaScript externas.
- Las alertas no demuestran errores de mezcla; el máster no permite aislar decks ni validar fraseo exacto.

## Beta v0.4.2-beta.2 · 16 noviembre 2026 · Web y documentación verificadas

- Publicación del Release oficial beta.2 con sitemap XML, URL canónica, Open Graph de las dos páginas, manifiesto local y nuevo conjunto de regresión.
- **95/95 pruebas automatizadas correctas**: 77 JavaScript, 5 Python de seguridad y 13 Python/FFmpeg con audio sintético. GitHub Actions y Pages verificados.
- Sin audio comercial, datos privados, integraciones corporativas ni cambios en bibliotecas o USB. Sigue pendiente la validación física del hardware DJ y el acceso autorizado al nodo remoto.

## Mejora de descubrimiento web · 16 noviembre 2026

- Se añaden URLs canónicas y OpenGraph para compartir la aplicación y la biografía de NEBØA, un manifiesto local y sitemap con las dos páginas públicas. Sin servicios externos ni rastreadores.
- Tres pruebas nuevas de metadatos, integridad de rutas y manifiesto; no afecta al render de audio ni al acceso a bibliotecas originales.

## Beta v0.4.2-beta.1 · 16 noviembre 2026 · Historial reversible y nueva descripción de artista

- Controles accesibles **Deshacer / Rehacer** para las últimas 30 reordenaciones: propuestas armónicas, ordenaciones por BPM/energía, cambios manuales y restauración. Los cambios se aplican en memoria; sin escritura en Rekordbox, USB o pistas.
- El historial no registra operaciones idénticas, descarta la opción Rehacer cuando hay una nueva edición y se reinicia cuando se importa otra sesión o playlist.
- Biografía y web de NEBØA refinadas: nombre público **César López**, anteriormente **Cesare il Galo**, ubicación general **España** y presentación artística en español e inglés.
- Se incorporan pruebas de historial y de aislamiento de los datos de cada DJ. **92/92 pruebas automatizadas superadas**: 74 JS, 5 de seguridad y 13 renderizados/mediciones con audio sintético en FFmpeg.

## Beta v0.4.1-beta.2 · 16 noviembre 2026

- Segunda beta pública: incluye la página de artista, biografía bilingüe (NEBØA / Cesare il Galo), contacto profesional y ejemplo ficticio de techno hipnótico.
- 87 pruebas automatizadas superadas: 69 JavaScript, 5 Python seguridad y 13 Python con FFmpeg y audio generado para pruebas.
- Release formal publicado en GitHub y verificado por la API oficial; sin dependencia del GitHub corporativo.

## Artista y documentación · 16 noviembre 2026

- Presentación oficial de NEBØA como proyecto artístico de César López Caparrós, anteriormente Cesare il Galo, con biografía bilingüe y página de artista independiente.
- Enlace a la página de artista desde DJ Studio; el campo de nombre de DJ y las sesiones siguen vacíos y genéricos para cada usuario.
- Nuevas pruebas de integridad de identidad, navegación y protección de datos internos; sin dependencia de servicios externos para utilizar la aplicación.
- Ejemplo descargable de playlist ficticia (techno hipnótico 140–145 BPM), más regresión automatizada de importación y transición. No contiene canciones reales.

## Open-source update · 16 noviembre 2026

- Publicado el código fuente en GitHub, con licencia MIT, avatar visual original NEBØA, documentación de arquitectura, FAQ, guías de contribución y plantilla de pull requests.
- Corregida la comprobación de integridad SHA-256: una pista cuyo contenido haya cambiado se rechaza **antes** de comprobar la disponibilidad opcional de FFmpeg. Esta mejora elimina una falsa dependencia en el job de seguridad CI y asegura un fallo temprano sin generar archivos.
- La regresión de seguridad se ha reproducido además con FFmpeg ausente del `PATH`: 5/5 pruebas correctas. Las otras 77 pruebas siguen pasando localmente.
- La aplicación continúa en beta; sin claims de certificación para XDJ/CDJ ni permisos para modificar bases de datos de otros productos.

## Beta 0.4.1 · Integridad SHA-256 y auditoría de normalización · 16 noviembre 2026

- El motor registra la huella SHA-256 de cada fuente durante la medición. Si cambia antes o durante el renderizado, la copia se rechaza; la copia verificada lleva también su propia huella.
- Nuevo `python3 normalizer.py preflight --output-dir ...`: consulta de disponibilidad FFmpeg, reserva de disco y destino sin crear carpetas ni ficheros.
- El iniciador Mac comprueba el preflight antes de lanzar el servidor/navegador y se detiene con un mensaje si falta espacio.
- Nueva opción **Descargar auditoría CSV** en lotes: LUFS, true peak, LRA, ganancia, valor previsto, valor final, formato, estado y SHA-256. Solo nombres de archivos, sin rutas privadas; campos peligrosos protegidos contra fórmulas de hojas de cálculo.
- El lote vuelve a contrastar la huella de cada pista al empezar a renderizar. Se ha endurecido la tolerancia de duración final a 0,5 segundos.
- Validado posteriormente el 16 de noviembre de 2026: 64 pruebas JavaScript + 13 pruebas Python con FFmpeg y audio sintético (incluidos FLAC/WAV/MP3, sin sobrescritura y HTTP local) + 5 pruebas Python de seguridad = **82 pruebas automatizadas correctas**. No se ha utilizado audio real.
- Sigue pendiente el pen físico y la prueba en hardware CDJ/XDJ.


## Beta 0.4.0 · Normalizador LUFS/true peak · 16 noviembre 2026

- Nueva pestaña **Normalizar**, con objetivos −16/−14/−12/−11/−10/−9 LUFS y límite −1,5 dBTP.
- Companion local Python 3.10+ y FFmpeg (loopback 127.0.0.1, no cloud) para mediciones EBU R128. Motor independiente de Rekordbox y de sus bases de datos.
- Política **gain-only**: no compresión ni limitadores dinámicos ocultos; subida máxima +6 dB, techo true peak y margen preventivo. Puede quedar por debajo de los LUFS solicitados si subir más no es seguro.
- Opciones de copias FLAC 24-bit, WAV 24-bit y MP3 320 kbps. Siempre salida NUEVA, verificada con una segunda medición y sin sobrescribir originales. El resultado no se reexporta automáticamente a OneLibrary.
- Flujo de lote (hasta 20 audios): medición de todos primero, creación posterior solo mediante confirmación explícita, cancelación después de pista actual y parada segura cuando falta espacio.
- Medición y aplicación protegidas por token de sesión y staging_id de la pista; evita normalizar un archivo diferente al de la previsualización. Peticiones a localhost y protección contra solicitudes de otras webs.
- Nuevo iniciador macOS `Iniciar Normalizador.command`. En otras plataformas se utiliza `python3 normalizer.py serve` con FFmpeg disponible.
- 76 pruebas automatizadas al desarrollar la versión: 63 JS + 13 Python/FFmpeg con audio sintético y endpoints locales; sin tocar colecciones reales ni pendrives.
- Pendiente: compatibilidad física de copias con el hardware, QA en navegadores y prueba en unidad USB real.

## Beta 0.3.0 · USB tag inspector + control de calidad · 16 noviembre 2026

- Nuevo lector local de etiquetas MP3 ID3v2.3, ID3v2.4, ID3v1 y FLAC Vorbis (título, artista, álbum, BPM, tonalidad).
- Lectura explícita y limitada a 300 archivos por lote, con posibilidad de cancelar/reanudar. Los originales nunca se modifican.
- Las listas provisionales aprovechan etiquetas presentes; si no hay datos, mantienen BPM, key, energía y cues desconocidos. La app no deduce estructura musical.
- El comparador comprueba también artista, evitando falsos positivos por títulos iguales entre DJs distintos. No confunde Original Mix con Extended Mix ni declara identidad OneLibrary.
- Nuevo diagnóstico del USB: archivos de 0 bytes, demasiado pequeños, posibles duplicados por nombre + tamaño (sin prueba de hash), dominios publicitarios y álbumes con valor.
- Exportación voluntaria del informe CSV (únicamente metadatos, tamaño y rutas relativas de los archivos seleccionados).
- Soporte de archivos no compatibles: se señalan como no analizados; nunca se simulan etiquetas.
- Motor validado con tests sintéticos y flujo de interfaz. No se ha conectado un pendrive físico ni instalado dependencias.
- Versión 0.3.0 sigue siendo BETA; prueba real USB, navegadores adicionales y licencia pública quedan pendientes.

## Beta 0.2.0 · USB / PEN · 16 noviembre 2026

- Nueva pestaña USB / PEN y selector de carpeta completo. El DJ concede permiso local desde el navegador; no existe monitorización automática ni acceso remoto.
- Inventario por nombres y tamaños de MP3, WAV, FLAC, AIFF, M4A y otros formatos, sin leer audio ni bases de datos.
- Detección de OneLibrary mediante presencia de PIONEER/rekordbox/exportLibrary.db y Device Library mediante export.pdb. Nunca abre ni modifica los archivos.
- Comparación de una sesión con archivos del dispositivo: coincidencias aproximadas, faltantes, ambiguas y **posibles versiones** distinguidas de coincidencias por nombre.
- Opciones para cargar un XML de Rekordbox existente en la carpeta USB, crear una lista provisional desde nombres de audio (BPM, key y cues desconocidos), olvidar el dispositivo, y medir voluntariamente un audio que coincida de forma única.
- Límites preventivos de lectura e interfaz para bibliotecas masivas; no se ejecuta ordenamiento armónico de más de 500 pistas desde una misma lista.
- 34 pruebas automatizadas correctas y comprobación visual de la pantalla en Chrome.
- Pendiente: prueba física con pen real, lectura de playlists internas de la base OneLibrary y prueba de equipos CDJ. No se ha alterado ni montado ningún USB real durante la creación de esta versión.

## Beta 0.1.0

- Importación de Rekordbox XML y CSV/TSV.
- Mix Coach, Camelot/BPM, recomendaciones de orden, Hot Cues propuestos.
- Medición indicativa de RMS/pico con Web Audio cuando el usuario elige un archivo.
- Exportación de sesión CSV/JSON sin rutas privadas.
- Interfaz local-first sin dependencias ni cuentas.
