# TASKS — Inventario Global de Pendientes (App Focus RPG)

*Última actualización: 2026-12-28*
*Estado base del repositorio:* **MVP v0.3** — Bloques 1 a 4 de [Plan_Inicializacion_Proyecto.md](./Plan_Inicializacion_Proyecto.md) completados (6 vistas operativas en español, persistencia local IndexedDB `Dexie.js` v2 + respaldo JSON, dominio puro en `src/domain/`, UI estructural y primeros assets `.webp` en `public/assets/`).
*Nueva referencia de cliente:* **Devolución Pre-MVP v0.4 (`2026-12-27`)** — `Informe_Revision_Pre-MVP_v0.4.docx` (Drive `AppFocusRPG/OTROS`), cuyas prioridades quedan incorporadas en `T-31`..`T-37`.

Este documento centraliza **todas las tareas pendientes** del proyecto en el plano **funcional**, **UX/UI**, **técnico/stack**, **calidad/testing**, **definiciones con el cliente** y **evolución post-MVP**. El desglose técnico por subtareas (`T-XX.1`, `T-XX.2`, ...) para ejecutar cada ítem vive en [Plan_Implementacion_Tasks.md](./Plan_Implementacion_Tasks.md).

---

## 1. Marco de Referencia: Auditoría con el Cliente y Documentación Base

Todas las prioridades, dependencias y límites de alcance de este backlog toman como fuente autoritativa:

- **Auditoría de dudas con el cliente:** [docs/Auditoria_Dudas_Cliente.md](../docs/Auditoria_Dudas_Cliente.md)
- **Análisis de propuesta, requisitos (`RF`/`RNF`/`RN`/`RES`/`DEP`) y decisiones v0.2 (`DEC-01`..`DEC-06`):** [docs/Analisis_Proyecto_Focus_RPG.md](../docs/Analisis_Proyecto_Focus_RPG.md)
- **Esquema de base de datos (`BaseDatosFocus` v3) y proyección relacional:** [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md)
- **Documento conceptual original (`SRC-01`):** [docs/Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1 (1).docx](../docs/Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1%20(1).docx)

### Resumen vigente de la Auditoría con el Cliente (`2026-12-23`)

| Referencia | Estado en Auditoría | Decisión / Situación actual | Impacto en `TASKS` |
| :--- | :--- | :--- | :--- |
| `DEC-01` / `DEC-02` / `OPEN-01`..`03` | ✅ Resuelta | Stack React + Vite + TS + Tailwind + Motion + Dexie; pruebas web en PC/móvil; 100% offline en MVP; empaquetado futuro opcional con Capacitor/Tauri. | Habilita Bloque 1 (`T-01`..`T-17`); difiere nativo a `T-23`. |
| `DEC-03` | ✅ Resuelta | 100% español en UI, documentación y comentarios de código. | Transversal a todas las tareas. |
| `DEC-04` / `OPEN-14` | ✅ Resuelta (Excluida) | Chat / diálogos asistidos por IA descartados hasta completar la app base; diálogos preescritos en MVP. | Habilita `T-06`/`T-07`; difiere IA a `T-26`. |
| `DEC-05` / `OPEN-04`..`05` | ✅ Resuelta | Arte, sprites, escenarios y guiones 100% a cargo del cliente (arquitectura *data-driven* en `src/content/*.json` y `public/assets/`). | Desacopla Bloque 1 del arte final; integración definitiva en `T-22`. |
| `DEC-06` / `OPEN-12`..`13` | ✅ Resuelta | Sin cuentas ni servidor en MVP; persistencia *local-first* en IndexedDB con exportación/importación JSON. | Refuerzo en `T-08`/`T-09`; nube diferida a `T-25`. |
| `OPEN-11` | ✅ Resuelta | Carga manual obligatoria de libros con portada y páginas siempre editables; ISBN/biblioteca colectiva solo a futuro. | Respetada en `T-01` y `T-04`; ISBN diferido a `T-26`. |
| `OPEN-19` | ✅ Resuelta | Notificaciones centradas en finalización de sesiones; alertas de distracciones/eventos/recordatorios a futuro. | Habilita `T-03`; alertas avanzadas en `T-23`. |
| `OPEN-22` | ✅ Resuelta | El usuario es el protagonista estilo novela visual: solo se registra su **nombre** y los personajes se dirigen a él por ese nombre. | Habilita `T-28` y la personalización de diálogos/cinemáticas (`T-06`, `T-07`, `T-27`). |
| **`OPEN-06`** | ⏳ Pendiente activa | Definir nivel de animaciones (novela visual con sprites/transiciones vs. Live2D/Rive/cuadro a cuadro). | Condiciona `T-22` (no bloquea Bloque 1). |
| **`OPEN-07`** | 🟡 Parcialmente resuelta | Primera sesión única diaria y no repetición de avisos **confirmadas e implementadas**. Pendiente definir propuesta de **«modo rápido»** con el cliente. | Condiciona `T-18` (no bloquea `T-07`). |
| **`OPEN-08`** | ⏳ Postergada | Definir horas de lectura / libros definitivos para transiciones de la Biblioteca (`danada` → `parcial` → `recuperada`). Hoy provisorio en `balance.json`. | Condiciona `T-19`. |
| **`OPEN-09`** | ⏳ Postergada | Definir sistema de progresión definitivo: utilidad del **nivel de XP**, reglas de expediciones, umbral mínimo ante interrupción, desbloqueos por vínculo y economía de recursos. | Condiciona `T-19`, `T-20`, `T-21`. |
| **`OPEN-20`** | ✅ Resuelta | **Cantidad de acompañantes activos:** confirmado que los acompañantes activos van **entre 1 y 5** (mínimo 1, máximo 5; party inicial de 3 aventureros provisionales). | Habilita tope `1..5` en `T-31`, `T-32`, `T-34` y `T-26`. |
| **`OPEN-21`** | ✅ Resuelta (UX) | **Cinemáticas estilo novela visual:** aprobada la eliminación de botones anterior/siguiente y contador; avance al pulsar pantalla, modo automático y opción saltar (v0.4). | Habilita ajuste en `T-37` (`T-27` ya completada). |
| **`OPEN-23`** | ✅ Resuelta (Aventureros) | **XP en misiones:** las misiones NO otorgan XP de aventureros (solo monedas y vínculo con guía). La XP de aventureros es exclusiva de concentración (v0.4). | Habilita corrección en `T-36`. |
| **`OPEN-24`** | ⏳ Pendiente activa | **Límite 3h cronómetro y tope 240 min:** definir si a las 3h finaliza o sigue sin recompensas, y revisar tope diario de 240 min (Anexo v0.4). | Condiciona `T-19`. |
| **`OPEN-25`** | ⏳ Pendiente activa | **XP general del jugador y economía:** definir si habrá XP general distinta a combate y moneda premium / uso de oro y materiales (Anexo v0.4). | Condiciona `T-19`, `T-20`. |
| **`OPEN-26`** | ✅ Resuelta | **Barra inferior del Pueblo y pestaña única de Personajes:** se conserva la barra inferior de party actual y se unifica Personajes en 1 pestaña subdividida en Aventureros y NPCs. | Desbloquea `T-31`. |
| **`OPEN-27`** | ✅ Resuelta | **Misiones e Historial:** diálogo diario opcional con +1 afinidad de incentivo, reasignar pendientes de ayer conservando recompensa, mantener botón Editar e Historial en su pestaña actual. | Desbloquea `T-36`. |
| **`OPEN-28`** | ✅ Resuelta | **Etiqueta `lectura`, Cronómetro y Temporizador:** `lectura` en Expediciones no da XP a Biblioteca; Cronómetro confirmado como modalidad ascendente; entrada manual de minutos (múltiplos de 5 hasta 180) en escritorio; bloqueo de navegación crítico. | Desbloquea `T-32`, `T-35`. |
| **`OPEN-10`** | ⏳ Postergada | Definir fórmula definitiva de **racha flexible** y tope saludable anti-exceso (`RN-05`). Hoy provisorio en `balance.json`. | Condiciona `T-19`. |
| `OPEN-15`..`18` | ⚪ Descartadas | Proyecto unipersonal sin plazos ni modelo comercial definido. | Fuera de alcance (`T-26` solo referencia futura). |

---

## 2. Convenciones de Prioridad y Estado

- **Estados:** `[ ]` Pendiente · `[~]` En progreso · `[x]` Completada · `[!]` Bloqueada por decisión externa
- **Prioridades:** `P0` (Inmediata / solicitada explícitamente) · `P1` (Alta — cierra brechas funcionales o deuda técnica clave) · `P2` (Media — enriquece experiencia, resiliencia o calidad) · `P3` (Futura / Fase 2–3)
- **Regla de orden:** Se presentan **en primera instancia** todas las tareas que **NO dependen de la aceptación del cliente** (Bloque 1: requerimientos ya definidos por el equipo/usuario, capacidades funcionales del producto y mejoras propias del stack tecnológico), seguidas por las **condicionadas a la auditoría con el cliente** (Bloque 2) y el **horizonte post-MVP** (Bloque 3).
- **Regla de cierre y control de versiones (Git):** al terminar una funcionalidad o tarea **no se pueden hacer `git commit` ni `git push`**. Los cambios deben quedar en local tras validar con `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`, esperando revisión y confirmación manual del usuario.

---

## 3. Bloque 1 — Tareas Independientes del Cliente (Ejecutables en el Estado Actual)

> Estas tareas **no requieren aprobación previa del cliente**: responden a decisiones ya vigentes (`DEC-01`..`DEC-12`), a requerimientos explícitos de desarrollo/producto, o a deuda técnica y mejoras objetivas del stack (**React 19 + Vite 8 + TypeScript + Tailwind v4 + Motion + Dexie 4 + Vitest**).

### 3.0 Prioridades Inmediatas — Cierre de Ciclo Pre-MVP v0.4 (Orden definido por el cliente)

> Fuente: `Informe_Revision_Pre-MVP_v0.4.docx` (§8 *Prioridades para Augusto*, 2026-12-27). Escritorio es la base de trabajo; apariencia móvil, segundo plano/offline, cinemáticas de restauración, animaciones de combate, transiciones y música quedan diferidos para etapas posteriores.

- [ ] **`T-31` — Separación Ciudadanos vs. Aventureros, 2 aventureros provisionales y ajuste de fichas**
  - **Prioridad:** `P0` | **Categoría:** Dominio + UX/UI | **Depende del cliente:** No (`DEC-07`, `OPEN-26` resuelta)
  - **Referencias:** `Informe v0.4 §2, §7`, `DEC-07`, `OPEN-26`, `personajes.json`, `VistaPueblo.tsx`, `VistaAventureros.tsx`
  - **Resumen:** Separar ciudadanos (`guia`, `bibliotecaria`) de aventureros (no seleccionables para expediciones/combate ni con XP de combate). Agregar 2 aventureros provisionales para formar party inicial de 3 (con techo futuro de 5 en combate). Conservar la barra inferior del Pueblo para la party configurada actual y unificar la vista de Personajes en una sola pestaña subdividida entre **Aventureros** (stats de combate `HP`, `ATK`, `DEF`, `SPD`, `Crit%`, nivel/progreso XP, expediciones realizadas, tiempo total y biografía; sin tasa de finalización ni recursos aportados individuales) y **NPCs / Ciudadanos** (nivel de vínculo como dato principal).

- [ ] **`T-32` — Flujo completo de Concentración (Etiquetas, Temporizador manual/Cronómetro 3h, Bloqueo y Resultados)**
  - **Prioridad:** `P0` | **Categoría:** Funcional + Dominio + UX/UI | **Depende del cliente:** No (`DEC-08`, `DEC-09`, `OPEN-28` resuelta)
  - **Referencias:** `Informe v0.4 §3`, `DEC-08`, `DEC-09`, `OPEN-28`, `VistaExpedicion.tsx`, `operaciones.ts`
  - **Resumen:** Reemplazar `misionId` por etiqueta de actividad (incluyendo `lectura`, aclarando que no otorga XP de biblioteca ni vínculo con bibliotecaria) + nombre libre opcional. Soportar **Temporizador** (anotación manual de minutos en múltiplos de 5 min hasta 180 min en escritorio; slider diferido a móvil) y **Cronómetro** (tiempo ascendente sin duración fijada, tope de recompensas 3h). **Bloqueo de navegación** crítico durante sesión activa en pantalla dedicada, botón «Interrumpir expedición» con confirmación sin penalización ni tasa de fracaso, y pantalla de resultados mostrando tiempo efectivo y recompensas acreditadas realmente una sola vez.

- [x] **`T-33` — Combate automático funcional con estadísticas reales y recompensa única**
  - **Prioridad:** `P0` | **Categoría:** Funcional + Dominio + Combate | **Depende del cliente:** No (`DEC-11`, `RF-07`)
  - **Referencias:** `Informe v0.4 §6`, `DEC-11`, `RF-07`
  - **Resumen:** Implementar motor de batalla automática por turnos usando `HP`, `ATK`, `DEF`, `SPD` y `Crit%` de los aventureros frente a enemigo básico (ej. Orco), con UI mínima (nombres, barras de vida y registro de ataques). Sin XP por combate. La primera victoria otorga oro, materiales y vínculo; repetir un nivel superado muestra aviso previo y no entrega recompensas. *(Implementada con estadísticas base en `personajes.json` filtrando estrictamente `rol === 'aventurero'` según decisión A1).*

- [x] **`T-34` — Acceso a Campaña desde el Pueblo y mapa secuencial de niveles**
  - **Prioridad:** `P0` | **Categoría:** Funcional + UX/UI | **Depende del cliente:** No (`DEC-11`, `RF-07`)
  - **Referencias:** `Informe v0.4 §6`, `DEC-11`, `VistaPueblo.tsx`, `baseDatos.ts` (v3 `progresoCampana`)
  - **Resumen:** Agregar acceso a Campaña desde el Pueblo (ej. puerta de salida) hacia un mapa de niveles conectados de dificultad creciente con jefe final. Desbloqueo secuencial tras cada primera victoria y pantalla de selección de party antes de iniciar combate sin temporizador. *(Implementada con acceso desde el hotspot «Campaña» en `VistaPueblo` manteniendo las 6 pestañas principales en `navegacion.ts` según decisión A3).*

- [x] **`T-35` — Biblioteca v0.4: Estantería vs. Mesa, lectura bloqueada, saludo diario y XP de edificio**
  - **Prioridad:** `P1` | **Categoría:** Funcional + Dominio + UX/UI | **Depende del cliente:** No (`DEC-10`)
  - **Referencias:** `Informe v0.4 §4`, `DEC-10`, `VistaBiblioteca.tsx`, `baseDatos.ts` (v3)
  - **Resumen:** Diferenciar hotspots: Estantería abre colección + «Añadir libro» (`paginasTotales` obligatorio, barra y `%` leído); Mesa inicia sesión de lectura (elegir libro registrado + temporizador/cronómetro con bloqueo de navegación, y al finalizar preguntar hasta qué página se leyó). Saludo breve único diario de la bibliotecaria al primer ingreso del día a la biblioteca. Calcular restauración mediante XP propia de biblioteca derivada de actividades de lectura. *(Implementada en la Mesa solo con temporizador `+/-` 5 min hasta 180 min —sin cronómetro ascendente— según decisión A2).*

- [ ] **`T-36` — Misiones e Historial v0.4: sin XP de combate, reasignación de pendientes y estadísticas por etiqueta**
  - **Prioridad:** `P1` | **Categoría:** Funcional + Dominio | **Depende del cliente:** No (`DEC-08`, `DEC-12`, `OPEN-27` resuelta)
  - **Referencias:** `Informe v0.4 §2, §5`, `DEC-08`, `DEC-12`, `OPEN-27`, `operaciones.ts`, `VistaMisiones.tsx`, `VistaHistorial.tsx`
  - **Resumen:** Quitar la acreditación de XP a aventureros al completar misiones (mantener monedas y vínculo con guía). En el primer ingreso diario, el Guía pregunta si se desean registrar misiones con él (opción de saltear; si se completa el diálogo inicial, suma **+1 punto de afinidad**). Al cambiar de día, limpiar del tablero las misiones completadas conservándolas en `VistaHistorial` y ofrecer reasignar al día actual las pendientes del día anterior conservando su recompensa. Mantener botón «Editar» en misiones no completadas e incorporar estadísticas de tiempo por etiquetas en `VistaHistorial`.

- [x] **`T-37` — Ajuste de Cinemáticas v0.4 (sin anterior/siguiente ni contador; tap, auto y saltar)**
  - **Prioridad:** `P1` | **Categoría:** UX/UI | **Depende del cliente:** No (`DEC-12`, `OPEN-21`)
  - **Referencias:** `Informe v0.4 §5`, `DEC-12`, `OPEN-21`, `T-27`
  - **Resumen:** Actualizar el reproductor de cinemáticas (`T-27`) eliminando botones anterior/siguiente y contador; habilitar avance al pulsar la pantalla, modo automático y botón saltar. *(Implementada en `src/domain/cinematicas.ts` y `src/ui/contenedores/ReproductorCinematica.tsx`).*

### 3.1 Rediseños Funcionales y UX Prioritarios (Solicitados — Planificados, No Ejecutados Aún)

- [x] **`T-01` — Biblioteca inmersiva a pantalla completa con hotspots y modales de libros**
  - **Prioridad:** `P0` | **Categoría:** Funcional + UX/UI | **Depende del cliente:** No *(diseño base aprobado como borrador sujeto a cambios)*
  - **Referencias:** `RF-04.2`, `RF-04.3`, `RN-06`, `OPEN-11`, `VistaPueblo.tsx` (patrón de referencia)
  - **Resumen:** Replicar en `VistaBiblioteca` la arquitectura panorámica inmersiva de `VistaPueblo` (el fondo de toda la pestaña es la ilustración del estado actual de la biblioteca: `danada`, `parcial` o `recuperada`), incorporar HUD superior de restauración y vínculo, colocar un botón **«Añadir libro»** sobre uno de los estantes que abra el modal de alta dentro de la biblioteca, y un botón **«Libros»** en otro apartado que abra una ventana emergente con los libros cargados donde al hacer clic sobre cualquier libro se pueda ver y actualizar su progreso (sesiones, páginas, capítulo, edición, completado y eliminación).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-01](./Plan_Implementacion_Tasks.md#t-01--biblioteca-inmersiva-a-pantalla-completa-con-hotspots-y-modales-de-libros)

- [x] **`T-02` — Modal detallado de estadísticas por Aventurero / Personaje (desde Aventureros y Pueblo)**
  - **Prioridad:** `P0` | **Categoría:** Funcional + UX/UI | **Depende del cliente:** No *(diseño base aprobado como borrador sujeto a cambios; compatible con 1–5 personajes de `OPEN-20`)*
  - **Referencias:** `RF-03.1`, `RF-03.2`, `OPEN-09`, `OPEN-20`, `VistaAventureros.tsx`, `VistaPueblo.tsx`
  - **Resumen:** Crear un modal reutilizable de estadísticas detalladas para cada personaje (progresión de XP actual/acumulada, desglose de vínculo, métricas de expediciones —completadas, interrumpidas, tasa de éxito, tiempo total/promedio/máximo, recursos generados, últimas sesiones—, métricas específicas según rol y estado activo) accesible al hacer clic en cualquier ficha de `VistaAventureros` **y** al hacer clic en cualquier personaje de la barra inferior de `VistaPueblo`.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-02](./Plan_Implementacion_Tasks.md#t-02--modal-detallado-de-estadísticas-por-aventurero--personaje-desde-aventureros-y-pueblo)

- [x] **`T-27` — Esqueleto reutilizable de cinemáticas estilo Novela Visual y cinemática básica inicial de prueba**
  - **Prioridad:** `P0` | **Categoría:** Funcional + UX/UI | **Depende del cliente:** No para el esqueleto y la demo *(sirve precisamente para validar `OPEN-21` y `OPEN-06` con el cliente)*
  - **Referencias:** `RF-06`, `SRC-01 [P57]`, `OPEN-21`, `OPEN-22`, `OPEN-06`, `DEC-05`
  - **Resumen:** Construir la arquitectura reutilizable de cinemáticas estilo novela visual para toda la aplicación (paisaje ilustrado de fondo a pantalla completa, cuadro de diálogo inferior oscuro gris/negro con nombre y texto del hablante, aparición en pantalla del personaje que habla y transición dinámica al alternar entre múltiples personajes, todo dirigido por datos en JSON y compatible con el nombre del protagonista `T-28`) e incluir una **cinemática básica inicial de prueba** con los assets existentes para mostrársela al cliente y validar estilo y ritmo (orientado a pocas cinemáticas de 1 a 5 minutos).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-27](./Plan_Implementacion_Tasks.md#t-27--esqueleto-reutilizable-de-cinemáticas-estilo-novela-visual-y-cinemática-básica-inicial-de-prueba)

### 3.2 Funcionalidades Pendientes del Producto (Independientes del Cliente)

- [x] **`T-28` — Registro del nombre del protagonista (estilo novela visual) y personalización de diálogos**
  - **Prioridad:** `P1` | **Categoría:** Funcional + UX/UI | **Depende del cliente:** No *(confirmada en `OPEN-22`)*
  - **Referencias:** `OPEN-22`, `DEC-06`, `RF-06`, `estadoJugador`, `dialogos.json`, `T-06`, `T-07`, `T-27`
  - **Resumen:** Registrar únicamente el **nombre** del usuario como protagonista en la primera entrada (modal breve estilo novela visual, sin login ni campos extra), persistirlo en `estadoJugador.nombreJugador` con soporte en respaldo JSON y edición posterior, e interpolar `{{nombreJugador}}` en bienvenidas, diálogos y cinemáticas para que todos los personajes se dirijan directamente al usuario por su nombre.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-28](./Plan_Implementacion_Tasks.md#t-28--registro-del-nombre-del-protagonista-estilo-novela-visual-y-personalización-de-diálogos)

- [x] **`T-29` — Panel desplegable / modal de misiones del día desde el tablón del Pueblo**
  - **Prioridad:** `P1` | **Categoría:** Funcional + UX/UI | **Depende del cliente:** No
  - **Referencias:** `RF-01`, `RF-04.1`, `VistaPueblo.tsx`, `VistaMisiones.tsx`
  - **Resumen:** Cambiar el comportamiento del hotspot **«Misiones»** (tablón de misiones en `VistaPueblo`) para que, al hacer clic, **no redirija directamente** a `#/misiones`, sino que abra un panel desplegable / emergente in situ mostrando las misiones asignadas al día con sus respectivos estados (`Pendiente`, `Completada`, `Pospuesta`), manteniendo un enlace secundario opcional para gestionar el tablero completo en `#/misiones`.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-29](./Plan_Implementacion_Tasks.md#t-29--panel-desplegable--modal-de-misiones-del-día-desde-el-tablón-del-pueblo)

- [x] **`T-30` — Inmutabilidad de misiones completadas (bloquear edición y eliminación en dominio y UI)**
  - **Prioridad:** `P1` | **Categoría:** Funcional + Integridad de Datos | **Depende del cliente:** No
  - **Referencias:** `RF-01.3`, `RN-02`, `RNF-01`, `operaciones.ts`, `TarjetaMision.tsx`, `VistaMisiones.tsx`
  - **Resumen:** Impedir la edición y eliminación de misiones cuyo estado ya sea `'completada'` (tanto en `editarMision`/`eliminarMision` de `src/db/operaciones.ts` como ocultando los botones **«Editar»** y **«Eliminar»** en `TarjetaMision.tsx`/`VistaMisiones.tsx`), evitando desbalances en IndexedDB entre el historial de misiones y las recompensas ya acreditadas; mantener edición, posposición y eliminación libre en misiones `pendiente` y `pospuesta`.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-30](./Plan_Implementacion_Tasks.md#t-30--inmutabilidad-de-misiones-completadas-bloquear-edición-y-eliminación-en-dominio-y-ui)

- [x] **`T-03` — Vigilancia y notificación global de expedición vencida en toda la SPA**
  - **Prioridad:** `P1` | **Categoría:** Funcional | **Depende del cliente:** No
  - **Referencias:** `RF-02.2`, `RNF-03`, `OPEN-03`, `OPEN-19`, `VistaExpedicion.tsx`
  - **Resumen:** Resolver la brecha actual donde el disparo de la notificación Web (`Notification API`) y la detección automática de cierre solo se ejecutan cuando `VistaExpedicion` está montada. Elevar el observador de vencimiento a nivel global (`MarcoPrincipal` / hook dedicado) garantizando aviso inmediato y cierre o reclamo idempotente sin importar en qué pestaña esté el usuario.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-03](./Plan_Implementacion_Tasks.md#t-03--vigilancia-y-notificación-global-de-expedición-vencida-en-toda-la-spa)

- [x] **`T-04` — Temporizador opcional de sesión de lectura integrado en Biblioteca**
  - **Prioridad:** `P1` | **Categoría:** Funcional | **Depende del cliente:** No
  - **Referencias:** `SRC-01 [P46]`, `RF-04.2`, `RN-03`, `RNF-03`
  - **Resumen:** Permitir elegir un libro y una duración opcional antes de leer fuera de la app (reutilizando el motor de reloj real `Date.now() - iniciadaEn` sin obligación de usarlo) para que, al regresar, los minutos reales se precarguen automáticamente en `DialogoSesionLectura`.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-04](./Plan_Implementacion_Tasks.md#t-04--temporizador-opcional-de-sesión-de-lectura-integrado-en-biblioteca)

- [x] **`T-05` — Preselección de personaje en Expediciones (`?personajeId=`) y parámetros de ruta consistentes**
  - **Prioridad:** `P2` | **Categoría:** Funcional | **Depende del cliente:** No
  - **Referencias:** `RF-02.1`, `navegacion.ts`, `relojExpedicion.ts`, `T-02`
  - **Resumen:** Extender el parser de query strings en hash para soportar `#/expedicion?personajeId=<id>` (en paralelo a `?misionId=`), habilitando el acceso directo *«Enviar a expedición»* desde el modal detallado de un personaje (`T-02`) con validación contra el catálogo local.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-05](./Plan_Implementacion_Tasks.md#t-05--preselección-de-personaje-en-expediciones-personajeid-y-parámetros-de-ruta-consistentes)

- [x] **`T-06` — Motor extensible de diálogos contextuales (`dialogos.json`) y retrato real en `CajaDialogo`**
  - **Prioridad:** `P1` | **Categoría:** Funcional + UX/UI | **Depende del cliente:** No *(usa textos provisionales editables por el cliente bajo `DEC-05`)*
  - **Referencias:** `RF-01.3`, `RF-02.3`, `RF-06`, `DEC-04`, `DEC-05`, `OPEN-22`, `T-28`, `CajaDialogo.tsx`
  - **Resumen:** Ampliar el esquema de `src/content/dialogos.json` de forma retrocompatible para soportar líneas reactivas por evento (misión completada, partida/regreso/interrupción de expedición, subida de nivel o vínculo, lectura registrada, libro completado, cambio de estado de biblioteca) y actualizar `CajaDialogo` para renderizar el sprite real del hablante con su expresión (reemplazando las iniciales actuales).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-06](./Plan_Implementacion_Tasks.md#t-06--motor-extensible-de-diálogos-contextuales-dialogosjson-y-retrato-real-en-cajadialogo)

- [x] **`T-07` — Flujo conversacional guiado de planificación diaria con la Guía**
  - **Prioridad:** `P2` | **Categoría:** Funcional + UX/UI | **Depende del cliente:** No *(el «modo rápido» queda separado en `T-18` / `OPEN-07`)*
  - **Referencias:** `RF-01.1`, `RF-01.2`, `SRC-01 [P15]`–`[P17]`, `OPEN-07`
  - **Resumen:** Implementar un asistente conversacional paso a paso con la Guía (captura de lista de objetivos → selección de prioridad del día → asignación de dificultad → generación en lote en el tablero) lanzable desde la bienvenida diaria única o desde `VistaMisiones`, conviviendo sin fricción con el alta rápida actual.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-07](./Plan_Implementacion_Tasks.md#t-07--flujo-conversacional-guiado-de-planificación-diaria-con-la-guía)

- [x] **`T-08` — Enriquecimiento del Historial, estadísticas periódicas y exportación legible del Diario**
  - **Prioridad:** `P2` | **Categoría:** Funcional | **Depende del cliente:** No
  - **Referencias:** `RF-05.1`, `RF-05.2`, `OPEN-13`, `RNF-06`, `VistaHistorial.tsx`
  - **Resumen:** Mostrar nombres reales de los personajes participantes en expediciones (en lugar de solo el conteo), sumar filtro por rango de fechas / período (7 días, 30 días, mes actual, todo), resúmenes semanales/mensuales, filtro dedicado a reflexiones del diario y exportación legible a **Markdown** y **CSV** (complementando el respaldo técnico JSON).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-08](./Plan_Implementacion_Tasks.md#t-08--enriquecimiento-del-historial-estadísticas-periódicas-y-exportación-legible-del-diario)

- [x] **`T-09` — Robustecimiento de `respaldo.ts`, integridad referencial y gestión segura de almacenamiento local**
  - **Prioridad:** `P1` | **Categoría:** Funcional + Datos | **Depende del cliente:** No
  - **Referencias:** `RNF-01`, `DEC-06`, `OPEN-12`, `OPEN-13`, `respaldo.ts`
  - **Resumen:** Ampliar `validarRespaldo` para verificar enums (`estado`, `prioridad`, `dificultad`, `rol`, `estadoVisual`), referencias válidas (`registrosLectura.libroId`, `expediciones.personajesIds`, `expediciones.misionId`), manejo amigable de errores de cuota IndexedDB (`QuotaExceededError`), indicador de espacio estimado y opción protegida (doble confirmación + recomendación de exportar) para reiniciar los datos locales.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-09](./Plan_Implementacion_Tasks.md#t-09--robustecimiento-de-respaldots-integridad-referencial-y-gestión-segura-de-almacenamiento-local)

### 3.3 Stack Tecnológico, Arquitectura, Rendimiento y Calidad (Independientes del Cliente)

- [ ] **`T-10` — Consolidación de lógica duplicada en `src/domain/` y utilidades compartidas**
  - **Prioridad:** `P1` | **Categoría:** Stack / Arquitectura | **Depende del cliente:** No
  - **Referencias:** `operaciones.ts`, `relojExpedicion.ts`, `eventosHistorial.ts`, `TarjetaMision.tsx`, `VistaPueblo.tsx`, `VistaAventureros.tsx`
  - **Resumen:** Eliminar duplicaciones reales detectadas en el código: centralizar `recolectarFechasActivas`, `duracionAcreditableExpedicionMs`, cálculo de vínculo por lectura, `formatearFechaDDMMAAAA` (reimplementada en `TarjetaMision.tsx`) y helpers de presentación de personajes (`ordenarPersonajes`, `obtenerExpresionPersonaje`, `ETIQUETAS_ROL`, `obtenerIniciales`) en módulos únicos con pruebas unitarias.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-10](./Plan_Implementacion_Tasks.md#t-10--consolidación-de-lógica-duplicada-en-srcdomain-y-utilidades-compartidas)

- [ ] **`T-11` — Code splitting por vista y optimización del bundle en Vite**
  - **Prioridad:** `P1` | **Categoría:** Stack / Rendimiento | **Depende del cliente:** No
  - **Referencias:** `DEC-01`, `App.tsx`, `vite.config.ts`, `Plan_Inicializacion_Proyecto.md` (chunk actual `612.56 kB > 500 kB`)
  - **Resumen:** Implementar carga diferida (`React.lazy` + `Suspense`) para las vistas secundarias en `App.tsx`, configurar `build.rollupOptions.output.manualChunks` en `vite.config.ts` (separando `react`, `dexie`, `motion`) y auditar peso de imágenes `.webp` para reducir el bundle inicial por debajo de `500 kB` sin advertencias de Vite.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-11](./Plan_Implementacion_Tasks.md#t-11--code-splitting-por-vista-y-optimización-del-bundle-en-vite)

- [ ] **`T-12` — Soporte PWA real (offline de assets, manifest e íconos propios)**
  - **Prioridad:** `P2` | **Categoría:** Stack / Offline | **Depende del cliente:** No
  - **Referencias:** `DEC-02`, `OPEN-03`, `index.html`, `public/`
  - **Resumen:** Configurar `manifest.webmanifest`, Service Worker (vía `vite-plugin-pwa` o SW nativo en `public/`) para cachear el *app shell* y las escenas/sprites de `public/assets/` permitiendo carga 100% offline incluso tras recargar sin red, y reemplazar los íconos default del template de Vite (`public/favicon.svg`, `public/icons.svg`).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-12](./Plan_Implementacion_Tasks.md#t-12--soporte-pwa-real-offline-de-assets-manifest-e-íconos-propios)

- [ ] **`T-13` — `ErrorBoundary` global en español y persistencia de preferencias locales**
  - **Prioridad:** `P2` | **Categoría:** Stack / Resiliencia | **Depende del cliente:** No
  - **Referencias:** `RNF-01`, `DEC-03`, `App.tsx`, `baseDatos.ts`
  - **Resumen:** Envolver la aplicación con un `ErrorBoundary` en español que ofrezca recargar de forma segura o descargar un respaldo JSON de emergencia ante errores inesperados de render, e incorporar un almacenamiento liviano y tipado de preferencias locales del usuario (tema, animaciones reducidas opcionales, audio futuro).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-13](./Plan_Implementacion_Tasks.md#t-13--errorboundary-global-en-español-y-persistencia-de-preferencias-locales)

- [ ] **`T-14` — Pruebas de integración de UI, smoke tests E2E y pipeline CI**
  - **Prioridad:** `P1` | **Categoría:** Calidad / Testing / Stack | **Depende del cliente:** No
  - **Referencias:** `package.json`, `vite.config.ts` (hoy solo `environment: 'node'`, 12 archivos / 53 tests unitarios)
  - **Resumen:** Incorporar pruebas de componentes React (`@testing-library/react` + `happy-dom` sobre `fake-indexeddb`) para cubrir los flujos críticos (`T-01` Biblioteca inmersiva, `T-02` Modal de Aventurero, Misiones, Expediciones, Respaldo), agregar smoke tests E2E (Playwright en escritorio y viewport móvil) y crear workflow de CI en `.github/workflows/ci.yml` ejecutando `typecheck`, `lint`, `test` y `build`.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-14](./Plan_Implementacion_Tasks.md#t-14--pruebas-de-integración-de-ui-smoke-tests-e2e-y-pipeline-ci)

### 3.4 UX / UI Independientes del Arte Definitivo

- [ ] **`T-15` — Selector manual de tema (Claro / Oscuro / Sistema) y refinamiento de tokens en `tema.css`**
  - **Prioridad:** `P2` | **Categoría:** UX/UI | **Depende del cliente:** No *(mantiene tokens desacoplados para futura paleta anime en `T-22`)*
  - **Referencias:** `tema.css`, `MarcoPrincipal.tsx`, `T-13`
  - **Resumen:** Permitir al usuario alternar manualmente entre tema Claro, Oscuro y Sistema (mediante atributo `data-tema` en `<html>` + preferencia persistida), evitando depender solo de `prefers-color-scheme`, y completar tokens semánticos faltantes (ej. estados de peligro/error hoy con `red-700`/`red-400` hardcodeados en `TarjetaLibro.tsx` y `VistaHistorial.tsx`).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-15](./Plan_Implementacion_Tasks.md#t-15--selector-manual-de-tema-claro--oscuro--sistema-y-refinamiento-de-tokens-en-temacss)

- [ ] **`T-16` — Evolución visual de fichas de Aventureros, novela visual y hotspots interactivos**
  - **Prioridad:** `P2` | **Categoría:** UX/UI | **Depende del cliente:** No *(usa transiciones CSS/Motion base; animaciones avanzadas siguen en `T-22`/`OPEN-06`)*
  - **Referencias:** `SRC-01 [P57]`, `[P59]`, `ContenedorPersonaje.tsx`, `CajaDialogo.tsx`, `VistaPueblo.tsx`, `T-01`, `T-02`
  - **Resumen:** Enriquecer las fichas en `VistaAventureros` con retrato más protagonista (estilo carta de personaje) e indicador visual de expedición activa, sumar modo de escritura progresiva (*typewriter*) saltable en `CajaDialogo` respetando `prefers-reduced-motion`, y homologar el componente visual de hotspots panorámicos entre `VistaPueblo` y `VistaBiblioteca` (con pistas claras en móvil).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-16](./Plan_Implementacion_Tasks.md#t-16--evolución-visual-de-fichas-de-aventureros-novela-visual-y-hotspots-interactivos)

- [ ] **`T-17` — Auditoría integral de accesibilidad (WCAG AA) y pulido responsivo**
  - **Prioridad:** `P2` | **Categoría:** UX/UI + Accesibilidad | **Depende del cliente:** No
  - **Referencias:** `RNF-02`, `DialogoModal.tsx`, `MarcoPrincipal.tsx`, `T-01`, `T-02`
  - **Resumen:** Auditar y corregir contraste mínimo AA en textos y hotspots sobre fondos ilustrados (claro y oscuro), manejo de foco al abrir/cerrar `<dialog>` nativos y transiciones internas del modal de Biblioteca (`T-01`), navegación por teclado en escenas panorámicas, soporte completo de `prefers-reduced-motion` y uniformidad de estados vacíos/carga/error en las 6 vistas.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-17](./Plan_Implementacion_Tasks.md#t-17--auditoría-integral-de-accesibilidad-wcag-aa-y-pulido-responsivo)

---

## 4. Bloque 2 — Tareas Condicionadas a la Auditoría con el Cliente

> Estas tareas requieren definiciones o entregables pendientes en [docs/Auditoria_Dudas_Cliente.md](../docs/Auditoria_Dudas_Cliente.md). No deben inventarse reglas de negocio definitivas antes de recibir respuesta del cliente.

- [ ] **`T-18` — Propuesta, validación e implementación de «Modo rápido»**
  - **Prioridad:** `P1` | **Categoría:** Auditoría Cliente + Funcional/UX | **Depende del cliente:** Sí — **`OPEN-07`** *(pendiente explicación y aprobación)*
  - **Referencias:** `OPEN-07`, `RNF-02`, `SRC-01 [P51]`
  - **Resumen:** Documentar una propuesta concreta de «modo rápido» (planificación diaria exprés en 1 paso y atajos de registro de lectura en 2–3 toques sin diálogo extenso), presentarla al cliente y, una vez aprobada, implementarla respetando la primera sesión única diaria.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-18](./Plan_Implementacion_Tasks.md#t-18--propuesta-validación-e-implementación-de-modo-rápido)

- [ ] **`T-19` — Calibración definitiva de progresión, balance y racha flexible**
  - **Prioridad:** `P1` | **Categoría:** Auditoría Cliente + Dominio | **Depende del cliente:** Sí — **`OPEN-08`, `OPEN-09`, `OPEN-10`, `OPEN-24`, `OPEN-25`**
  - **Referencias:** `RF-02.1`, `RF-02.4`, `RF-03.1`, `RF-04.3`, `RF-05.2`, `RN-04`, `RN-05`, `balance.json`
  - **Resumen:** Incorporar la definición final del cliente para: fórmula/umbrales de XP propia de la Biblioteca (`OPEN-08`), balance de estadísticas de combate y campaña (`OPEN-09`), comportamiento al alcanzar las 3 horas en cronómetro y revisión del tope diario de 240 min (`OPEN-24`), eventual XP general del jugador (`OPEN-25`) y fórmula definitiva de racha flexible (`OPEN-10`). *(Nota: el cupo de acompañantes activos entre 1 y 5 ya quedó resuelto en `OPEN-20`).*
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-19](./Plan_Implementacion_Tasks.md#t-19--calibración-definitiva-de-progresión-balance-cupo-de-acompañantes-15-y-racha-flexible)

- [ ] **`T-20` — Economía de recursos: definición e implementación del gasto de `monedas` y `materiales`**
  - **Prioridad:** `P2` | **Categoría:** Auditoría Cliente + Funcional | **Depende del cliente:** Sí — **`OPEN-09`**
  - **Referencias:** `RF-02.3`, `SRC-01 [P6]`, `[P33]`, `operaciones.ts`, `Esquema_BD_Dbdiagram.md`
  - **Resumen:** Definir con el cliente el destino de las `monedas` y `materiales` (hoy se acumulan sin uso) —ej. mejoras cosméticas/mobiliario de la biblioteca, ítems/equipo de aventureros, vestimentas o reclutamiento— e implementar el inventario/catálogo de consumo con transacciones atómicas e idempotentes en Dexie.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-20](./Plan_Implementacion_Tasks.md#t-20--economía-de-recursos-definición-e-implementación-del-gasto-de-monedas-y-materiales)

- [ ] **`T-21` — Sistema de desbloqueos y eventos narrativos por nivel afectivo (Vínculo)**
  - **Prioridad:** `P2` | **Categoría:** Auditoría Cliente + Funcional | **Depende del cliente:** Sí — **`OPEN-09`, `DEC-05`**
  - **Referencias:** `RF-03.2`, `RF-03.3`, `SRC-01 [P37]`–`[P38]`
  - **Resumen:** Diseñar e implementar un catálogo dirigido por datos (`src/content/desbloqueos.json`) de recompensas por umbral de vínculo (historias personales, diálogos especiales, nuevas expresiones, ilustraciones o vestimentas) integrado con notificaciones sin repetición (`estadoJugador.eventosVistosIds`) y visible dentro del modal detallado de cada personaje (`T-02`).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-21](./Plan_Implementacion_Tasks.md#t-21--sistema-de-desbloqueos-y-eventos-narrativos-por-nivel-afectivo-vínculo)

- [ ] **`T-22` — Integración de dirección artística final, animaciones (`OPEN-06`), guiones y capa de audio**
  - **Prioridad:** `P2` | **Categoría:** Auditoría Cliente + UX/UI + Contenido | **Depende del cliente:** Sí — **`OPEN-06`, `DEC-05`**
  - **Referencias:** `RNF-04`, `DEP-01`, `OPEN-06`, `DEC-05`, `public/assets/`, `src/content/*.json`, `tema.css`
  - **Resumen:** Cerrar con el cliente el nivel de animaciones (`OPEN-06`: sprites/transiciones estilo novela visual vs. Live2D/Rive/cuadro a cuadro), integrar sprites por expresión (`_feliz`, `_concentrada`, `_orgullosa`, etc.), nombres/biografías/guiones definitivos, paleta y tipografía anime final en `tema.css`, fondos adicionales (expedición activa, variantes día/noche opcionales), íconos temáticos y efectos sonoros opcionales en `public/assets/audio/` con control de silencio.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-22](./Plan_Implementacion_Tasks.md#t-22--integración-de-dirección-artística-final-animaciones-open-06-guiones-y-capa-de-audio)

---

## 5. Bloque 3 — Horizonte Post-MVP (Fase 2 y Fase 3 — Diferidas)

> Capacidades confirmadas como **fuera del MVP actual** en [docs/Auditoria_Dudas_Cliente.md](../docs/Auditoria_Dudas_Cliente.md) y [docs/Analisis_Proyecto_Focus_RPG.md](../docs/Analisis_Proyecto_Focus_RPG.md). Se documentan para preservar coherencia arquitectónica y evitar decisiones incompatibles.

- [ ] **`T-23` — Empaquetado nativo móvil/escritorio (Capacitor / Tauri) y notificaciones locales del SO**
  - **Prioridad:** `P3` | **Categoría:** Post-MVP / Plataforma | **Depende del cliente:** Fase 2 (`DEC-02`, `OPEN-01`..`03`, `OPEN-19`)
  - **Referencias:** `DEC-02`, `RNF-03`, `RNF-05`, `DEP-02`, `OPEN-03`, `OPEN-19`
  - **Resumen:** Empaquetar la aplicación web con Capacitor (Android/iOS) y/o Tauri (Windows/macOS/Linux) para programar notificaciones locales nativas confiables con pantalla bloqueada, y realizar estudio de factibilidad técnica/permisos de SO para la detección opcional de apps distractoras mencionada en `OPEN-03`.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-23](./Plan_Implementacion_Tasks.md#t-23--empaquetado-nativo-móvilescritorio-capacitor--tauri-y-notificaciones-locales-del-so)

- [ ] **`T-24` — Expansión modular de edificios del Pueblo y personalización de espacios**
  - **Prioridad:** `P3` | **Categoría:** Post-MVP / Funcional | **Depende del cliente:** Fase 2 (`SRC-01 [P43]`, `[P53]`, `DEC-05`)
  - **Referencias:** `RF-04`, `RES-02`, `edificios.json`, `tipos.ts`
  - **Resumen:** Generalizar el motor de edificios más allá de `tipo: 'biblioteca'` para incorporar nuevos espacios temáticos (ej. Taller creativo, Academia, Salón de videojuegos) con su encargado, registro propio, escena inmersiva y hotspots dinámicos en el Pueblo.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-24](./Plan_Implementacion_Tasks.md#t-24--expansión-modular-de-edificios-del-pueblo-y-personalización-de-espacios)

- [ ] **`T-25` — Cuentas de usuario, sincronización en nube multi-dispositivo y migración SQL**
  - **Prioridad:** `P3` | **Categoría:** Post-MVP / Backend y Datos | **Depende del cliente:** Fase 2–3 (`DEC-06`, `OPEN-02`, `OPEN-12`)
  - **Referencias:** `DEC-06`, `OPEN-02`, `Esquema_BD_Dbdiagram.md` (§1.4)
  - **Resumen:** Incorporar autenticación, backend/PostgreSQL siguiendo el esquema DBML ya documentado en [Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md), normalizar `eventos_vistos`, migrar portadas a *object storage* y soportar sincronización *local-first* híbrida con resolución de conflictos.
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-25](./Plan_Implementacion_Tasks.md#t-25--cuentas-de-usuario-sincronización-en-nube-multi-dispositivo-y-migración-sql)

- [ ] **`T-26` — Exploración futura: apartado social, catálogo ISBN, elenco ampliado e IA conversacional**
  - **Prioridad:** `P3` | **Categoría:** Post-MVP / Fase 3 | **Depende del cliente:** Fase 3 (`OPEN-03`, `OPEN-11`, `DEC-04`, `OPEN-14`, `RES-03`)
  - **Referencias:** `RNF-06`, `RES-03`, `DEC-04`, `OPEN-03`, `OPEN-11`, `OPEN-14`, `OPEN-18`, `OPEN-20`
  - **Resumen:** Evaluar e implementar en etapas avanzadas: apartado social (amigos, aldeas visitables, desafíos compartidos y eventos temporales), búsqueda asistida por ISBN / biblioteca colectiva, reclutamiento de nuevos personajes (aprovechando el cupo de 1–5 acompañantes de `OPEN-20`) e integración opcional de IA conversacional sobre el diario con consentimiento explícito y privacidad estricta (`RNF-06`).
  - **Subtareas:** [Plan_Implementacion_Tasks.md — T-26](./Plan_Implementacion_Tasks.md#t-26--exploración-futura-apartado-social-catálogo-isbn-elenco-ampliado-e-ia-conversacional)

---

## 6. Resumen Rápido de Orden Sugerido de Ejecución

1. **Ola 0 (Prioridades Inmediatas Pre-MVP v0.4 — Cierre de ciclo jugable):** `T-31` (Ciudadanos vs. Aventureros + 2 provisionales + fichas) → `T-32` (Concentración con etiquetas, slider/cronómetro 3h, bloqueo y resultados reales) → `T-33` (Primer combate automático) → `T-34` (Acceso y mapa de Campaña) → `T-35` (Biblioteca v0.4) → `T-36` (Misiones sin XP de combate + limpieza diaria + estadísticas por etiqueta) → `T-37` (Cinemáticas tap/auto/saltar).
2. **Ola A (Rediseños clave y demo visual solicitados, sin bloqueo externo):** *(Completada: `T-01`, `T-02`, `T-27`, `T-28`, `T-05`)* · Pendiente refactor base: `T-10`.
3. **Ola B (Brechas funcionales y robustez del MVP, sin bloqueo externo):** *(Completada: `T-29`, `T-30`, `T-03`, `T-09`, `T-04`, `T-06`, `T-07`, `T-08`)*.
4. **Ola C (Stack, rendimiento, PWA, testing y UX base, sin bloqueo externo):** `T-11` (code splitting) → `T-14` (tests UI + E2E + CI) → `T-12` (PWA offline — diferido para etapa posterior según v0.4) → `T-13` (`ErrorBoundary` + preferencias) → `T-15` (selector de tema) → `T-16` y `T-17` (pulido y accesibilidad WCAG AA).
5. **Ola D (Al cerrarse cada `OPEN-XX` con el cliente):** `T-18` (`OPEN-07`) · `T-19` (`OPEN-08`/`09`/`10`/`20`/`24`/`25`) · `T-20` (`OPEN-09`/`25`) · `T-21` (`OPEN-09`) · `T-22` (`OPEN-06`/`DEC-05`).
6. **Ola E (Post-MVP):** `T-23` → `T-24` → `T-25` → `T-26`.
