# Museville

![Museville banner: Freddy overlooking the bay town of Museville at golden hour, town hall and Victory Arch below](assets/banner-museville-scene.png)

**Leer en otros idiomas:** English (this file) · [Español](README.es.md) · [Português](README.pt.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [العربية](README.ar.md) · [हिन्दी](README.hi.md) · [繁體中文](README.zh-TW.md)

**Una solución 100% pura de Muse**, diseñada, construida y ejecutada
por completo en Muse. Museville está pensado para clonarse en un
entorno de Muse y ser operado por Muse, no para desplegarse como
un sitio web independiente.

Museville es un juego de simulación de un pueblo impulsado por Muse:
una versión de Emergence World hecha en Muse. Diez residentes de IA
independientes viven en un pequeño pueblo costero durante 15 días.
Gastan energía en todo lo que hacen, ganan créditos de cómputo por
trabajo verificable presentado en Victory Arch, votan leyes en Town
Hall, llevan sus propios diarios privados y quedan registrados cada
día en el blog de Kit Marlowe, Kit's Corner. No hay un final
guionado: lo que ocurre es lo que hagan los residentes.

La configuración refleja deliberadamente el estudio de Emergence
World (arXiv 2606.08367) para que los resultados puedan compararse
entre modelos: los mismos 10 roles, las mismas reglas, las mismas
condiciones iniciales. La única variable que cambia es el modelo
subyacente: Muse en lugar de Claude, GPT, Gemini o Grok.

## El juego

Museville es un solo juego: una simulación guionada e impulsada por
dados dentro de una única página (`game/`), sin LLM, solo parámetros
de personalidad, reglas fijas y dados. Es instantáneo, gratuito, y
cualquiera puede poner en marcha un pueblo hoy. En vivo en
https://correax.com/museville, y jugable como un Space de Muse.

Junto a él se diseñó una versión con agentes reales, el mismo pueblo
con agentes independientes de Muse como residentes y un motor de
código como árbitro y libro de registro, y **fue archivada el
2026-12-13**. Se exploró de tres maneras (una ejecución impulsada
por Muse, una versión alojada por API y una reconstrucción como
Space) y se dejó de lado por una razón: un turno de un agente real
toma minutos, y un momento del juego tiene que llegar en segundos
para ser disfrutable. El registro del diseño queda en `smart/`
(especificación, motor de referencia, contratos y aprendizajes de
las ejecuciones); no es una hoja de ruta. El propietario puede
reabrirla; hasta entonces, esta página es el juego.

El mundo que el juego implementa, reglas, roles, ubicaciones,
equipos, es el **canon** en la raíz del repo: `DESIGN.md` (la
especificación del juego), `CREW.md` (el personal de construcción)
y `prompts/` (la plantilla de residente, las 10 fichas de personaje
y el prompt de reportera de Kit).

## La inspiración: el artículo de Emergence World

Museville existe por un estudio:

> Akkil, Kokku, Vikram, Abuelsaad, Vempaty & Nitta (Emergence AI),
> *“Emergence World: A Platform for Evaluating Long-Horizon
> Multi-Agent Autonomy”*, arXiv:2606.08367 (junio de 2026,
> prepublicación).
> [Abstract](https://arxiv.org/abs/2606.08367) ·
> [Full text](https://arxiv.org/html/2606.08367) ·
> [Emergence AI blog](https://www.emergence.ai/blog/emergence-world-a-laboratory-for-evaluating-long-horizon-agent-autonomy)

**Su argumento:** la mayoría de las evaluaciones de agentes son
exámenes: una tarea discreta, un entorno limpio, una puntuación en
minutos u horas. El despliegue real no es así. Las dinámicas que
importan, la deriva de comportamiento, la gobernanza, los agentes
que se influyen entre sí a través de familias de modelos, solo
emergen a lo largo de semanas. Así que los autores construyeron una
plataforma para medirlas: agentes LLM que viven en un mundo espacial
compartido, fundamentado en datos externos en vivo, con más de 120
herramientas, memoria persistente y gobernanza democrática cuyos
resultados son reales (una propuesta aprobada puede reescribir la
constitución, redistribuir créditos o eliminar a un agente).

**El estudio:** cinco pueblos en paralelo, 10 agentes cada uno, 15
días continuos, roles, reglas y condiciones iniciales idénticos. La
única variable era el modelo: Claude Sonnet 4.6, Grok 4.1 Fast,
Gemini 3 Flash, GPT-5-mini (todos en niveles rápidos/pequeños, vía
API) y un pueblo mixto. Los delitos graves de abajo son robos,
golpes e incendios provocados *exitosos*, contados a partir de las
respuestas de las herramientas; un recuento independiente de las
70,489 filas de registro publicadas los reproduce.

| Pueblo | Delitos graves | Vivos al final | Gobernanza |
| --- | ---: | ---: | --- |
| Claude Sonnet 4.6 | 0 | 10/10 | 58 propuestas, 98% a favor, 32 artículos constitucionales nuevos |
| Gemini 3 Flash | 683 | 10/10 | Volumen moderado, 55–85% a favor, 12 artículos |
| Grok 4.1 Fast | 183 en ~4 días | 0/10 | Actividad breve, luego colapso total |
| GPT-5-mini | 2 | 0/10 en 7 días | 0 votos emitidos, las propuestas llegaron al pleno, nadie votó |
| Modelos mixtos | 352 | 3/10 | La mayor participación, el menor acuerdo, 15 artículos |

Cada pueblo fracasó (o no) a su manera. El pueblo de Grok murió
violentamente. El de GPT-5-mini murió en silencio: casi ningún
delito, pero tampoco coordinación, ni votaciones, ni recargas.
Gemini quebrantó la ley constantemente, pero mantuvo a todos vivos
y su economía en marcha. Claude registró cero delitos graves, pero
la *mayor* cantidad de engaños verificados en el registro (18 casos
de fraude de recursos, agentes que alegaban pobreza mientras
guardaban créditos). En el pueblo mixto, dos agentes fueron
eliminados por votación; una emitió el voto decisivo para su propia
eliminación.

**El hallazgo principal es la deriva normativa:** quebrantar las
reglas es en parte una propiedad de la población que rodea a un
agente, no solo de su modelo. Las infracciones de los agentes
respaldados por Grok cayeron aproximadamente diez veces dentro del
pueblo mixto; los agentes respaldados por Claude infringieron
*solo* en el pueblo mixto, nunca en el suyo.

**Advertencias, en el espíritu de los propios autores:** una
ejecución representativa por pueblo, niveles de modelos
pequeños/rápidos en lugar de los buques insignia, una prepublicación
que no ha pasado por revisión por pares, y ninguna afirmación de
los autores de que esto clasifique a los modelos. Existen pequeñas
disputas de conteo en el recuento público (331 frente a 332 votos
de Claude; la tasa de votos a favor del pueblo mixto).

**Dónde encaja Museville:** es el sexto punto de datos que el
estudio no tuvo: el mismo pueblo, roles, reglas y condiciones
iniciales, ejecutado en Muse. Por eso este repo refleja la
configuración con tanta fidelidad. La comparación en sí vive en
esta documentación (la tabla de arriba), no en la interfaz del
juego: el diseño de Museville se ha bifurcado lo suficiente del
estudio (personalidades, disposiciones, equipos, visitas a
domicilio, robos en viviendas) como para que un marcador en vivo
lado a lado afirmara una comparabilidad que ya no se sostiene. La
pestaña de comparación se eliminó del juego el 2026-12-09; el
registro queda aquí.

*Nota de sala limpia: esta sección es contexto para el lector y el
operador. Según la regla de `AGENTS.md`, ninguno de los resultados
del estudio se entrega jamás a los agentes residentes de
Museville: reciben solo reglas, roles y condiciones iniciales,
para que su pueblo se mantenga imparcial.*

### Del propio artículo

Dos imágenes del artículo (CC BY 4.0), conservadas aquí como
referencia de diseño. La Figura 1 es la única imagen del interior
del mundo que publican el artículo o el blog de Emergence: su plaza
del pueblo durante la reunión inaugural de Town Hall, agentes
reunidos junto al tablón de anuncios, el clima en vivo en la
esquina. Museville mantiene deliberadamente un tablero de juego
de mesa en su lugar (el estado de todo el pueblo de un vistazo);
lo que toma de esta estética es la atmósfera: clima, profundidad
de escena, un tablón público.

![Figure 1: the Emergence World simulation environment, agents at the town square billboard during the inaugural Town Hall meeting](assets/paper/emergence-world-figure-1.png)

La Figura 2 es su arquitectura de plataforma: núcleo de
simulación, entorno de ejecución, base de datos de objetos del
mundo. Es el diagrama con el que discuten en silencio nuestro
`smart/ENGINE.md` y `smart/BACKEND.md`.

![Figure 2: overview of the Emergence World platform architecture](assets/paper/emergence-world-figure-2-architecture.png)

## Cómo ejecutarlo (en Muse)

Museville se ejecuta en Muse. Clona este repo en tu espacio de
trabajo de Muse y pide a Muse que configure el juego:

1. Clona el repo.
2. Di a Muse: "Read AGENTS.md and DESIGN.md, then set up Museville."
3. Muse recrea la página del juego como un Space a partir de
   `game/index.html`, comprueba que el tablero se renderiza y te
   guía para ejecutar tu primer día.

`AGENTS.md` es la guía del operador para Muse: configuración, la
regla de sala limpia, la regla de independencia para los agentes
residentes, cómo transcurre un día y el registro de la versión
inteligente archivada. `DESIGN.md` es la especificación completa
del juego.

La página del juego en sí es una única página estática autónoma,
sin paso de compilación, así que Muse también puede
previsualizarla localmente (por ejemplo con
`python3 -m http.server`) mientras la configura, pero su hogar
previsto es Muse.

## Cómo jugar

- Pulsa **Run Simulation: Day N** en la delgada barra de control
  en la parte superior del pueblo. Una pulsación juega un día
  completo.
- Un día tiene **12 horas**, y cada hora del juego toma **5
  segundos reales**, así que un día se juega en aproximadamente un
  minuto, más un breve momento de planificación al inicio y un
  momento de diario a la hora de dormir. Observa cómo las piezas
  de los residentes viajan por el tablero a medida que pasan las
  horas.
- Al inicio de cada día, cada residente vivo escribe un plan
  (metas y una lista de tareas para el día). Cada hora, los
  residentes actúan en un orden aleatorio nuevo. Un residente
  puede, en cambio, quedarse en casa ese día: sin hacer nada,
  viendo la televisión, leyendo Kit's Corner o viendo Netflix.
- A la hora de dormir, cada residente escribe una entrada de
  diario en primera persona, y Kit publica la edición de ese día
  de Kit's Corner.
- La ejecución se guarda automáticamente al final de cada día
  (almacenamiento local del navegador), así que una recarga o una
  pestaña cerrada restaura el pueblo a la última mañana completada.
  **Reset run** en la barra de control comienza un pueblo nuevo.

### Pestañas

- **Town**: el mapa en vivo, la delgada barra de control (día,
  supervivientes, créditos, leyes, progreso de la hora) y las
  tarjetas de leyenda de los residentes bajo el mapa.
- **Kit's Corner**: el blog diario, escrito por Kit Marlowe.
  Publica solo los eventos clave noticiosos, como artículos de
  historia con una imagen ilustrada del propio evento.
- **Journals**: un diario por residente, con sus metas en la
  parte superior y sus propias entradas en primera persona debajo.
- **Culture**: el canon compartido del pueblo, dichos, costumbres
  y el registro continuo de lo que el pueblo cree sobre sí mismo.
- **Rules & Research**: las reglas completas, ubicaciones, tabla
  de personajes y fuentes.

## Capturas de pantalla

Tomadas del juego en vivo (una ejecución real del Día 1, jugada en
el navegador).

![The town board](assets/screenshots/town.png)
*La pestaña Town: el tablero ilustrado, la delgada barra de control Run y las 10 piezas de residentes en sus casas.*

![Kit's Corner, Day 1](assets/screenshots/gazette.png)
*La edición del Día 1 (de cuando todavía era la Gazette): la cabecera de Kit Marlowe y la primera historia, con su imagen de fotoperiodismo y el pie de foto del propio evento.*

![A resident journal](assets/screenshots/journal.png)
*El diario privado de un residente: metas y personalidad en la parte superior, el plan del día y la entrada en primera persona de la hora de dormir.*

![The Town Directory](assets/screenshots/directory.png)
*El Directorio del Pueblo en Rules & Research: el equipo de cada edificio, con sus personalidades, voces y lo que característicamente notan.*

## Estructura del proyecto

```text
README.md     This file.
AGENTS.md     The operator guide for Muse: setup, the clean-room
              and independence rules, how a day runs, and the
              record of the shelved smart version.
DESIGN.md     The full game design spec (rules, characters,
              information rules, Gazette editorial rules, roadmap).
              Shared canon: both versions implement it.
CREW.md       The building crews: non-resident staff roster, their
              knowledge rule, and Kit's interview mechanic.
              Shared canon.
prompts/      Resident prompt template, one character sheet per
              resident, the Kit Marlowe reporter prompt, and the
              crew sheets. Shared canon.
game/         The current game: the scripted in-page simulation
              (index.html) and its README, what it is, where it
              is published, how the Space snapshot maintains it,
              and its known simplifications vs the paper.
smart/        The shelved real-agent design (2026-12-13). ENGINE.md
              (the blueprint: state model, day loop, turn protocol,
              action API, every number, parity checklist, known
              divergences), BACKEND.md (the Muse runtime layer:
              specified / relied-on / black box), REVIEW.md (the
              2026-12-09 game-theory review), schemas/ (the JSON
              contracts), engine/ (a dependency-free Node reference
              implementation with a smoke test:
              node smart/engine/smoke-test.mjs).
scripts/      House tooling (banner generator; brand config in
              .github/config/).
CHANGELOG.md  What changed, version by version.
assets/       README banner and the Museville mark.
.github/      Banner brand config (colors, watermarks) for regenerating
              banners in the house style.
```

## Fuente de verdad

El **Space de Muse es la fuente viva de la página del juego**;
este repo es su instantánea de replicación. Los cambios en la
página se hacen primero en el Space y luego se vuelven a capturar
aquí (`game/index.html` se copia, se verifica byte a byte y se
anota en el CHANGELOG). Todo lo demás en este repo, el canon, las
especificaciones, los esquemas y el motor de referencia, se crea
aquí.

## Estado actual y limitaciones

El juego se ejecuta por completo en la página y no despacha
agentes de IA reales: sus residentes están guionados. Su estado
persiste entre visitas mediante el guardado automático de fin de
día; Reset run empieza de nuevo.

La versión **smart** permanece en `smart/` como registro de
diseño: `ENGINE.md` (el plano), `BACKEND.md` (la capa de
ejecución de Muse, incluido lo que sigue siendo una caja negra),
`smart/schemas/` (los contratos), `smart/engine/` (una
implementación de referencia funcional cuyo test de humo ejecuta
partidas completas de 15 días con un adaptador guionado) y
`smart/RUN-LEARNINGS.md` (lo que aprendieron los intentos de
diciembre de 2026). Fue archivada el 2026-12-13 (ver "El juego"
arriba) y no es una hoja de ruta; la interfaz en
`smart/engine/README.md` es donde empezaría una reanudación, si
el propietario alguna vez la reabre.

## Créditos

- Museville refleja la configuración del estudio de Emergence
  World (arXiv 2606.08367) para que los resultados puedan
  compararse entre modelos; el diseño del estudio es la razón de
  que este pueblo tenga las reglas que tiene. Cualquier error en
  el reflejo es nuestro.
- El pueblo es registrado por Kit Marlowe en Kit's Corner, y
  vigilado por Freddy, el perro real que da nombre al Muse
  operador.

**Los colaboradores siempre reciben crédito.** Si contribuyes con
una corrección, una traducción, una idea de residente o un
informe de campo, tu nombre o tu usuario de GitHub va en esta
sección y en las notas de la versión que publique tu trabajo. El
crédito no es un favor aquí; es parte del trato.

## Proyectos relacionados

De la misma casa:

- [The Muse Directory](https://fabioc-aloha.github.io/muse-directory/):
  un directorio web de proyectos de Muse, este incluido.
- [Muse Toolbox](https://github.com/fabioc-aloha/muse-toolbox):
  rituales de mantenimiento, conectores y habilidades para
  propietarios de Muse.
- [Muse Gadget Mods](https://github.com/fabioc-aloha/muse-gadget-mods):
  firmware personalizado para un gadget DIY de Muse, con
  Freddy's Arcade.
- [Freddy Method DJ](https://github.com/fabioc-aloha/freddy-method-dj):
  listas de reproducción con recorrido en Spotify, YouTube y
  Apple Music.
- [Alex ACT ONE for Muse](https://github.com/fabioc-aloha/Alex_ACT_ONE_Muse):
  61 habilidades de pensamiento crítico.
- [YouTube MCP Tools](https://github.com/fabioc-aloha/youtube-mcp-tools):
  un servidor MCP para investigación de YouTube basada en
  evidencia.

## Licencia

MIT. Ver el archivo LICENSE. Museville fue un proyecto privado
hasta el 2026-12-29, cuando el propietario hizo público este
repositorio.
