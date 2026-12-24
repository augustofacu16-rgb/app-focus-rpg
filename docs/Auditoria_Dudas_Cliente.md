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
  - *Respuesta:* *(pendiente)*

- [ ] **OPEN-07 — Modo rápido y primera sesión única del día** `[Parcialmente resuelta]`**:** ¿Te parece sumar un "modo rápido" para días con poco tiempo? Y respecto al chat/bienvenida con la guía: ¿debería ser único en la **primera sesión del día**, evitando que en la 2da entrada se repitan diálogos, visuales, interfaz y procesamiento de novedades previas (ej.: si un personaje subió de nivel de un día a otro o se desbloqueó algo nuevo)?
  - *Impacto:* flujo de entrada diario, persistencia de fecha de última visita / eventos ya vistos y usabilidad sin fricción (`RNF-02`).
  - *Respuesta (2026-12-23):*
    - **Confirmado — Primera sesión única del día:** la interacción con la guardiana ocurre una sola vez al día; en entradas posteriores se ingresa directamente a la ciudad. Las notificaciones de desbloqueos y subidas de nivel tampoco deben repetirse.
    - **Pendiente — Modo rápido:** el cliente pide que le expliquemos un poco más cómo nos lo imaginamos antes de decidir si se incorpora.

- [ ] **OPEN-21 — Cinemáticas estilo novela visual** `[Parcialmente resuelta]`**:** ¿Cómo deberían verse, cuánto durar y cuándo dispararse las cinemáticas narrativas dentro de la aplicación?
  - *Contexto / módulo:* Motor transversal de cinemáticas / Novela Visual (introducción, eventos narrativos, hitos de edificios y desbloqueos de vínculo; relacionado con `OPEN-06` y `DEC-05`).
  - *Fecha:* 2026-12-23
  - *Respuesta del cliente (2026-12-23):* imagina **pocas cinemáticas al estilo de novela visual**, con una duración estimada de **entre 1 y 5 minutos**.
  - *Propuesta visual/técnica para validar con demo:* paisaje ilustrado de fondo a pantalla completa, cuadro de diálogo inferior oscuro (gris/negro semitransparente) con el texto y nombre del hablante, aparición en pantalla del personaje que habla y transición dinámica entre personajes cuando participan varios en la misma escena.
  - *Pendiente de cierre:* armar el esqueleto reutilizable del motor con una **cinemática básica inicial de prueba** (`T-27`), mostrársela al cliente para validar formato visual, ritmo, transiciones entre hablantes y definir disparadores y guiones definitivos.

- [ ] **OPEN-23 — Asignación de experiencia (XP) en misiones:** ¿Bajo qué criterios y condiciones debería asignarse la experiencia (XP) al completar misiones? (Por ejemplo: si depende solo de dificultad/prioridad, si requiere condiciones adicionales o vínculo con tiempo/expediciones, qué personajes la reciben —todos los aventureros, solo equipo activo o según tipo de misión—, y cómo convive con la XP otorgada por expediciones vinculadas a una misión).
  - *Contexto / módulo:* Misiones (`VistaMisiones`, `calcularRecompensaMision`, `completarMisionSinTemporizador`, `balance.json`; relacionado con `OPEN-09` y `T-19`).
  - *Fecha:* 2026-12-24
  - *Nota actual:* En el MVP se usa una fórmula provisional configurable en `balance.json` (`xpPorDificultad` × `multiplicadorPrioridadDelDia`) acreditada a personajes con rol `'aventurero'`.
  - *Respuesta:* *(pendiente — a conversar con el cliente)*

---

## 2. Postergadas (para cuando el proyecto avance)

> Dudas de balance fino y otras consultas no esenciales para la etapa temprana.

- [ ] **OPEN-08 — Ritmo de progreso de la Biblioteca** `[Postergada]`**:** ¿Cuántas horas de lectura (o libros completados) deberían hacer falta para restaurar la biblioteca del estado 1 al 2 y al 3?
  - *Nota:* mientras tanto se pueden usar valores provisorios configurables en `src/content/balance.json`.
  - *Respuesta (avance 2026-12-23):* el cliente se sentará a definir el sistema de progresión al día siguiente (ver nota en **OPEN-09**).

- [ ] **OPEN-09 — Reglas de expediciones** `[Postergada]`**:** ¿Cuántos aventureros se pueden enviar juntos como máximo? Si se interrumpe una sesión antes de tiempo, ¿hay un tiempo mínimo (ej. 5 min) para recibir recompensa parcial?
  - *Nota:* mientras tanto se pueden usar valores provisorios configurables en `src/content/balance.json` (`maxAventurerosPorExpedicion: 3`, `minutosMinimosParaRecompensa: 1`).
  - *Respuesta (avance 2026-12-23):* el cliente va a definir el sistema de progresión próximamente (indicó "mañana"). De momento, plantea que todos los personajes tendrán un **nivel afectivo** (para desbloquear sus historias) y que los aventureros además tendrán un **nivel de experiencia**, cuya utilidad exacta y reglas de expediciones aún están por definirse. Respecto al cupo de acompañantes/aventureros, ver **OPEN-20**.

- [ ] **OPEN-10 — "Racha flexible" y tope anti-exceso** `[Postergada]`**:** ¿Cómo deberían funcionar? (ej.: días de descanso que no rompen racha, tope diario de XP, rendimientos decrecientes tras X horas).
  - *Respuesta:* *(pendiente — sujeto a la definición del sistema de progresión)*

- [ ] **OPEN-20 — Cantidad de acompañantes activos** `[Parcialmente resuelta]`**:** ¿Cuántos acompañantes podrá tener activos el usuario en simultáneo (en el equipo/pueblo y/o al enviarlos juntos a una expedición)?
  - *Contexto / módulo:* Aventureros, Pueblo (barra inferior de equipo) y Expediciones (`OPEN-09`, `balance.json`).
  - *Fecha:* 2026-12-23
  - *Respuesta (avance 2026-12-23):* el cliente indicó que lo ideal sería **entre 1 y 5** acompañantes activos. En el MVP actual existen 3 personajes base (`guia`, `aventurera`, `bibliotecaria`) y `src/content/balance.json` conserva el valor provisorio `maxAventurerosPorExpedicion: 3`.
  - *Pendiente de cierre:* confirmar el tope exacto dentro del rango 1–5 cuando se incorporen más personajes y precisar si ese límite rige para un equipo/party activo en el pueblo, para los participantes de cada expedición, o para ambos.

---

## 3. Resueltas y descartadas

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
