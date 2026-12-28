# Auditoría de Dudas para el Cliente

Registro vivo de dudas, preguntas abiertas y definiciones pendientes con el cliente a medida que avanza el proyecto.

**Convención de uso:**
- `- [ ]` **Pendiente**: duda abierta (a preguntar ahora o postergada para una etapa posterior).
- `- [x]` **Resuelta / Descartada**: tachar la pregunta (`~~...~~`), indicar fecha y documentar la **Respuesta / Decisión** debajo.
- Nuevas dudas que surjan durante el desarrollo se agregan con ID correlativo (`OPEN-19`, `OPEN-20`, ...).
- **Fuente base:** [Analisis_Proyecto_Focus_RPG.md](./Analisis_Proyecto_Focus_RPG.md) (secciones 0 y 5).

---

## 1. Pendientes activas (para enviar / confirmar con el cliente)

- [ ] **OPEN-06 — Nivel de animaciones:** ¿Para los personajes y escenas alcanza con transiciones suaves de sprites/expresiones (estilo novela visual clásica), o se busca algo más animado (Live2D, Rive, cuadro por cuadro)?
  - *Impacto:* complejidad técnica de renderizado y carga de producción de assets. *(Complemento sugerido fuera de tu borrador).*
  - *Actualización (2026-12-27, Informe Pre-MVP v0.4):* Las animaciones de combate, cinemáticas de restauración y transiciones entre escenarios quedan diferidas para etapas posteriores; en el próximo prototipo bastan barras de vida, nombres y registro de ataques.
  - *Respuesta:* *(pendiente para fase posterior)*

- [ ] **OPEN-07 — Modo rápido y primera sesión única del día** `[Parcialmente resuelta]`**:** ¿Te parece sumar un "modo rápido" para días con poco tiempo? Y respecto al chat/bienvenida con la guía: ¿debería ser único en la **primera sesión del día**, evitando que en la 2da entrada se repitan diálogos, visuales, interfaz y procesamiento de novedades previas (ej.: si un personaje subió de nivel de un día a otro o se desbloqueó algo nuevo)?
  - *Impacto:* flujo de entrada diario, persistencia de fecha de última visita / eventos ya vistos y usabilidad sin fricción (`RNF-02`).
  - *Respuesta (2026-12-23):*
    - **Confirmado — Primera sesión única del día:** la interacción con la guardiana ocurre una sola vez al día; en entradas posteriores se ingresa directamente a la ciudad. Las notificaciones de desbloqueos y subidas de nivel tampoco deben repetirse.
    - **Actualización (2026-12-27, Informe Pre-MVP v0.4):** En el primer ingreso del día, el guía saluda y permite registrar misiones mediante un diálogo breve (objetivos, prioridad y dificultad), manteniendo el menú de misiones para gestión posterior. Además, la **bibliotecaria** recibe al jugador con un diálogo breve en el **primer ingreso a la biblioteca de cada día** (en accesos posteriores del mismo día se entra directo, permaneciendo visible para conversaciones voluntarias).
    - **Pendiente — Modo rápido:** el cliente pide que le expliquemos un poco más cómo nos lo imaginamos antes de decidir si se incorpora.

- [x] ~~**OPEN-21 — Cinemáticas estilo novela visual:** ¿Cómo deberían verse, cuánto durar y cuándo dispararse las cinemáticas narrativas dentro de la aplicación?~~
  - *Contexto / módulo:* Motor transversal de cinemáticas / Novela Visual (introducción, eventos narrativos, hitos de edificios y desbloqueos de vínculo; relacionado con `OPEN-06` y `DEC-05`).
  - *Estado:* Resuelta en lo funcional y UX de reproducción (2026-12-27, Informe Pre-MVP v0.4). *(Quedan para diseño futuro del cliente los guiones y disparadores definitivos).*
  - *Respuesta (2026-12-23 y 2026-12-27):* Pocas cinemáticas al estilo novela visual (1 a 5 minutos), con paisaje de fondo, cuadro oscuro inferior y transición entre hablantes. En el informe v0.4 el cliente **aprobó la eliminación de los botones anterior/siguiente y del contador**, el **avance al pulsar la pantalla**, el **modo automático** y mantener una **opción para saltar la cinemática** cuando corresponda.

- [x] ~~**OPEN-23 — Asignación de experiencia (XP) en misiones:** ¿Bajo qué criterios y condiciones debería asignarse la experiencia (XP) al completar misiones?~~
  - *Contexto / módulo:* Misiones (`VistaMisiones`, `calcularRecompensaMision`, `completarMisionSinTemporizador`, `balance.json`; relacionado con `OPEN-09` y `T-19`).
  - *Estado:* Resuelta para XP de aventureros (2026-12-27, Informe Pre-MVP v0.4).
  - *Respuesta (2026-12-27):* **No otorgar XP de aventureros por completar misiones** (ni por batallas de campaña). Las misiones mantienen monedas y vínculo con el guía como recompensas. La **XP de aventureros se obtiene exclusivamente mediante sesiones de concentración** (expediciones). *(Nota: el cliente evalúa en el Anexo si existirá una XP general del jugador distinta de la de combate; ver `OPEN-24`).*

- [ ] **OPEN-24 — Comportamiento al alcanzar el límite de 3 horas en cronómetro y tope diario** `[Nueva — Anexo v0.4]`**:** Al usar el modo cronómetro (límite de recompensas de 3 horas), ¿al llegar al límite se finaliza automáticamente la sesión o se sigue registrando tiempo sin recompensas? ¿Se mantiene o ajusta el tope diario de recompensa plena de 240 minutos visto en la demo?
  - *Contexto / módulo:* Expediciones y Biblioteca (`balance.json`, `relojExpedicion`, `operaciones.ts`).
  - *Fecha:* 2026-12-27 (Informe Pre-MVP v0.4)
  - *Respuesta:* *(pendiente de definición por el cliente)*

- [ ] **OPEN-25 — Experiencia general del jugador y economía (oro / moneda premium)** `[Nueva — Anexo v0.4]`**:** ¿Existirá una experiencia general del jugador distinta de la XP de aventureros (donde podrían aportar las misiones)? ¿Habrá una moneda premium (gemas/diamantes) además del oro común, y la misión prioritaria diaria entregará una? ¿Qué usos concretos tendrán oro y materiales?
  - *Contexto / módulo:* Recursos, Misiones, Progresión (`recursos`, `estadoJugador`, `balance.json`).
  - *Fecha:* 2026-12-27 (Informe Pre-MVP v0.4)
  - *Respuesta:* *(pendiente de definición por el cliente)*

- [x] ~~**OPEN-26 — Barra inferior de party en Pueblo y pestaña unificada de Personajes:**~~
  - *Contexto / módulo:* `VistaPueblo.tsx`, `VistaAventureros.tsx` (Comentarios `[0]` y `[21]`/`[22]`, 2026-12-28).
  - *Estado:* **Resuelta** (2026-12-28).
  - *Respuesta del cliente (Bautista, 2026-12-28):*
    1. **Barra inferior del Pueblo:** acepta **conservarla** como barra de la party configurada actual (advirtiendo que a futuro con más personajes podría resultar incómoda, pero no es prioridad quitarla ahora).
    2. **Pestaña de Personajes:** aprueba **un único apartado de Personajes subdividido** en **Aventureros** (con XP y estadísticas de combate/expedición) y **NPCs / Ciudadanos** (`guia`, `bibliotecaria`, centrados en vínculo afectivo).

- [x] ~~**OPEN-27 — Misiones: diálogo diario opcional, inmutabilidad total, vencidas sin posponer e Historial:**~~
  - *Contexto / módulo:* `VistaMisiones.tsx`, `TarjetaMision.tsx`, `VistaHistorial.tsx` (Comentarios `[2]`/`[3]` y `[4]`/`[5]`, 2026-12-28).
  - *Estado:* **Resuelta** (2026-12-28).
  - *Respuesta del cliente (Bautista, 2026-12-28):*
    1. **Diálogo diario con el Guía:** opción de **saltear diálogo**; el guía pregunta si desea registrar sus misiones diarias con él (si dice que no, pasa directo a la interfaz; si completa el diálogo inicial con el guía, **suma +1 punto de afinidad** con el guía como incentivo).
    2. **Historial:** confirma que se refiere a la pestaña ya existente en el prototipo (`VistaHistorial`).
    3. **Misiones pendientes del día anterior:** al momento de armar las misiones diarias (y opcionalmente mencionado por el guía), mostrar las misiones que quedaron pendientes del día anterior para **poder reasignarlas al día actual conservando su recompensa**.
    4. **Botón Editar:** **conservar el botón «Editar»** (en misiones no completadas) para que el usuario pueda corregir títulos/detalles si lo necesita.

- [x] ~~**OPEN-28 — Etiqueta «lectura» en Expediciones vs. Biblioteca, Cronómetro y términos «sesión» / «fracaso al azar»:**~~
  - *Contexto / módulo:* `VistaExpedicion.tsx`, `VistaBiblioteca.tsx` (Comentarios `[6]`/`[7]`, `[8]`/`[9]`, `[10]`/`[11]`, `[12]`/`[13]`, `[14]`/`[15]`, `[16]`/`[17]`, `[18]`/`[19]`, 2026-12-28).
  - *Estado:* **Resuelta** (2026-12-28).
  - *Respuesta del cliente (Bautista, 2026-12-28):*
    1. **Etiqueta `lectura` en Expediciones vs. Biblioteca:** conservar la etiqueta `lectura` en Expediciones (orientada a subir XP de aventureros). **No otorga XP a la biblioteca ni afinidad con la bibliotecaria** (se sugiere aviso previo antes de iniciar); a pulir si al finalizar ofrece registrar avance en algún libro.
    2. **Cronómetro (tiempo ascendente):** confirmado como modalidad necesaria junto al Temporizador para actividades de duración incierta (ej. cocinar), deteniéndose cuando el usuario termina. *(Su tope de 3h y qué pasa al alcanzarlo sigue en `OPEN-24`).*
    3. **Temporizador en escritorio:** acepta **obviar la barra deslizante en escritorio** (dejándola como preferencia para móvil futuro) y usar **anotación manual de minutos** en múltiplos de 5 min hasta 180 min (considera tedioso usar solo botones `+/-` para subir de 5 en 5).
    4. **Aclaraciones:** «sesión» refiere a expediciones o sesiones de lectura con temporizador/cronómetro (por eso se quita `misionId`); «no debe fracasar al azar» fue un residuo accidental de borrador y **no requiere acción**; **bloqueo de navegación** durante sesiones activas reconfirmado como **«Muy importante»**.

---

## 2. Postergadas (para cuando el proyecto avance)

> Dudas de balance fino y otras consultas no esenciales para la etapa temprana.

- [ ] **OPEN-08 — Ritmo de progreso y XP de la Biblioteca** `[Postergada]`**:** ¿Cómo se calcula la experiencia propia de la biblioteca a partir del tiempo leído, los libros completados y el vínculo con la bibliotecaria, y cuáles serán los umbrales de restauración (estado 1 → 2 → 3)?
  - *Nota:* En `Informe_Revision_Pre-MVP_v0.4.docx` (2026-12-27) el cliente definió que la restauración debe progresar mediante **experiencia propia de la biblioteca** calculada desde actividades de lectura (no solo un contador de minutos).
  - *Respuesta (avance 2026-12-27):* El reparto exacto de puntos, umbrales y cinemáticas de mejora quedan pendientes de diseño por el cliente (Anexo v0.4). Mientras tanto se mantienen valores provisorios en `src/content/balance.json`.

- [ ] **OPEN-09 — Reglas de expediciones, estadísticas de combate y progresión** `[Postergada]`**:** ¿Cuál será el balance definitivo de recompensas, tiempo mínimo para recompensa parcial en interrupciones, escalado de estadísticas de combate (`HP`, `ATK`, `DEF`, `SPD`, `Crit%`) y diseño completo de niveles/enemigos/jefes de campaña?
  - *Nota:* mientras tanto se usan valores provisorios configurables en `src/content/balance.json` (`minutosMinimosParaRecompensa: 1`).
  - *Respuesta (avance 2026-12-27, Informe Pre-MVP v0.4):*
    - **Vínculo vs XP:** Todos los personajes conocidos tienen **nivel de vínculo afectivo** (para desbloquear historias). Solo los **aventureros** tienen XP y estadísticas de combate (`HP`, `ATK`, `DEF`, `SPD`, `Crit%`).
    - **Reglas cerradas en v0.4:** sesiones completadas nunca fracasan al azar; interrupciones conservan recompensa proporcional sin penalización ni tasa de fracaso; XP de aventureros es exclusiva de concentración (ni misiones ni batallas dan XP); temporizador en múltiplos de 5 min hasta 3h y cronómetro con tope de recompensa de 3h.
    - **Pendiente (Anexo v0.4):** ajuste fino de fórmulas, balance de combate, campaña completa y reclutamiento.

- [ ] **OPEN-10 — "Racha flexible" y tope anti-exceso** `[Postergada]`**:** ¿Cómo deberían funcionar? (ej.: días de descanso que no rompen racha, tope diario de XP, rendimientos decrecientes tras X horas).
  - *Respuesta:* *(pendiente — sujeto a la definición del sistema de progresión; ver también `OPEN-24` sobre el límite de 240 min en la demo)*.

---

## 3. Resueltas y descartadas

- [x] ~~**OPEN-20 — Cantidad de acompañantes activos:** ¿Cuántos acompañantes podrá tener activos el usuario en simultáneo (en la party de combate y al enviarlos a una expedición)?~~
  - *Contexto / módulo:* Aventureros, Expediciones y Campaña (`OPEN-09`, `balance.json`).
  - *Estado:* **Resuelta** (2026-12-28).
  - *Respuesta:* Confirmado que los **acompañantes activos van entre 1 y 5** (mínimo 1, máximo 5 tanto en party activa/combate como límite de cupo; en la etapa actual se inicia con 3 aventureros provisionales mientras se incorporan más personajes reclutables).

- [x] ~~**OPEN-01 — Plataforma objetivo inicial:** ¿En qué plataforma probar primero el prototipo (Android, iOS, Web o Desktop)?~~
  - *Estado:* Resuelta (`DEC-01` / `DEC-02`, 2026-12-23).
  - *Respuesta:* Navegador en PC (vista escritorio y móvil). Empaquetado futuro opcional con Capacitor (móvil) / Tauri (escritorio).

- [x] ~~**OPEN-02 — Uso final (celular, app o web) y multi-dispositivo:** ¿Siempre la vas a usar en celular, app o web?~~
  - *Estado:* Resuelta (2026-12-23).
  - *Respuesta:* Originalmente pensada como app móvil, pero sin inconvenientes en que el prototipo sea web. A futuro también ve valor en una versión de escritorio (compatible con el camino web → Capacitor / Tauri).

- [x] ~~**OPEN-03 — Modo offline y alcance del segundo plano:** ¿También debe funcionar en segundo plano y qué tan en segundo plano?~~
  - *Estado:* Resuelta (2026-12-23).
  - *Respuesta:* Offline 100% aprobado para el prototipo. A futuro le gustaría sumar un apartado social (amigos, aldeas visitables, desafíos compartidos y eventos temporales). Respecto al segundo plano: el cronómetro debe continuar aunque se cierre la aplicación (persistencia de `hora_inicio` + `duracion` al reabrir). Además, a futuro (fuera del prototipo) le gustaría detectar aplicaciones marcadas como distracciones por el usuario y advertirle que las cierre para no cancelar la expedición.

- [x] ~~**OPEN-04 — Confirmación de producción de arte y narrativa:** ¿Confirmás que todos los sprites, diseño de personajes, escenarios y diálogos los hacés vos?~~
  - *Estado:* Resuelta (`DEC-05`, 2026-12-23).
  - *Respuesta:* Confirmado: el cliente se encarga de todo (arte y narrativa). Inicialmente utilizará IA para los recursos visuales, manteniendo coherencia artística.

- [x] ~~**OPEN-05 — Imágenes del documento conceptual:** ¿Son referencias de estilo o prototipos de UI a replicar?~~
  - *Estado:* Descartada (2026-12-23).
  - *Respuesta:* Son solo conceptuales y no impactan en el desarrollo.

- [x] ~~**OPEN-11 — Carga de libros en Biblioteca (manual vs ISBN):** ¿Cómo deberían cargarse los libros?~~
  - *Estado:* Resuelta (2026-12-23).
  - *Respuesta:* Carga manual obligatoria incluyendo portada y datos. La cantidad de páginas debe ser **siempre editable manualmente**. A futuro se puede evaluar integración con ISBN o una biblioteca colectiva de libros registrados por los usuarios.

- [x] ~~**OPEN-12 — Persistencia local vs nube:** ¿Local-first o cuentas/servidor desde el día 1?~~
  - *Estado:* Resuelta (`DEC-06`, 2026-12-23).
  - *Respuesta:* Persistencia *local-first* en IndexedDB (`Dexie.js`), sin login ni servidor para el MVP.

- [x] ~~**OPEN-13 — Exportación / respaldo del diario e historial:** ¿Permitir exportar datos?~~
  - *Estado:* Resuelta (`DEC-06`, 2026-12-23).
  - *Respuesta:* Sí, respaldo mediante exportación/importación en formato JSON.

- [x] ~~**OPEN-14 — Confirmación de exclusión del chat con IA:** ¿Confirmás dejarlo afuera?~~
  - *Estado:* Resuelta (`DEC-04`, 2026-12-23).
  - *Respuesta:* Confirmado, excluido. Se trabajará con diálogos preescritos.

- [x] ~~**OPEN-15 — Objetivo del prototipo:** ¿Uso personal, grupo cerrado de testers o demo para financiamiento?~~
  - *Estado:* Descartada / Fuera de alcance (2026-12-23).
  - *Respuesta:* Proyecto totalmente unipersonal.

- [x] ~~**OPEN-16 — Fecha objetivo o plazo de entrega:** ¿Qué ventana de tiempo hay para el prototipo?~~
  - *Estado:* Descartada / Fuera de alcance (2026-12-23).
  - *Respuesta:* Sin plazos estimados de entrega.

- [x] ~~**OPEN-17 — Presupuesto / esquema de trabajo:** ¿Cómo se maneja el presupuesto/colaboración?~~
  - *Estado:* Descartada / Fuera de alcance (2026-12-23).
  - *Respuesta:* No aplica por ser un proyecto unipersonal sin plazos ni presupuesto comercial definido.

- [x] ~~**OPEN-18 — Modelo de negocio futuro:** ¿Pago único, suscripción sin gacha o freemium?~~
  - *Estado:* Descartada / Fuera de alcance (2026-12-23).
  - *Respuesta:* Fuera de alcance por ahora (proyecto unipersonal).

- [x] ~~**OPEN-19 — Alcance de las notificaciones:** ¿Para qué cosas particulares debería haber notificaciones?~~
  - *Estado:* Resuelta (2026-12-23).
  - *Respuesta:* Principalmente para la **finalización de sesiones**. Eventualmente (a futuro): alertas de distracciones, novedades, eventos y recordatorios.

- [x] ~~**OPEN-22 — Protagonista e interacción estilo novela visual (nombre del usuario):** ¿La interacción de todos los personajes es directamente con el usuario como protagonista (estilo novela visual), registrando únicamente su nombre?~~
  - *Contexto / módulo:* Identidad del jugador (`estadoJugador`), bienvenida inicial, diálogos contextuales (`T-06`) y cinemáticas (`T-27` / `OPEN-21`).
  - *Estado:* Resuelta (2026-12-23).
  - *Respuesta:* Confirmado por el cliente: el usuario es el protagonista (enfoque novela visual), solo se registra su **nombre** (sin cuentas, login ni perfil complejo en el MVP) y todos los personajes se dirigen a él por ese nombre en diálogos, bienvenidas y cinemáticas.

---

## 4. Registro de nuevas dudas (durante el desarrollo)

<!--
Plantilla para agregar nuevas dudas:
- [ ] **OPEN-XX — [Tema corto]:** [Pregunta concreta]
  - *Contexto / módulo:* [ej. Biblioteca, Expediciones, UI]
  - *Fecha:* YYYY-MM-DD
  - *Respuesta:* *(pendiente)*
-->
