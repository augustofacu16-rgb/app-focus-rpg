# Análisis de Propuesta: Aplicación de Productividad RPG

> [!NOTE]
> **Fuente analizada (`SRC-01`):** [Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1 (1).docx](./Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1%20(1).docx) — *Documento conceptual de diseño — Versión 0.1* (Diciembre 2026; 84 párrafos, 13 imágenes de referencia embebidas).
>
> **Aclaración metodológica:** Toda clasificación, proceso y requisito de las secciones 1 a 4 se apoya estrictamente en `SRC-01` (con localizadores `[P#]`). Las decisiones confirmadas del proyecto (v0.2) están registradas en la **sección 0**. La sección 6 (*Stacks tecnológicos*) sigue siendo **exploratoria** y conserva las alternativas técnicas originales evaluadas con el cliente.

## 0. Registro de Decisiones Confirmadas (v0.2 – v0.4)

**Fecha de registro inicial:** 2026-12-23 · **Actualización Pre-MVP v0.4:** 2026-12-27 (fuente: `Informe_Revision_Pre-MVP_v0.4.docx` en Drive `AppFocusRPG/OTROS`)

| ID | Decisión | Detalle | Resuelve / Afecta |
| :--- | :--- | :--- | :--- |
| `DEC-01` | **Stack tecnológico** | React + Vite + TypeScript + Tailwind CSS + Framer Motion (paquete `motion`) + IndexedDB (`Dexie.js`). | `OPEN-01` (parcial), `OPEN-12` (motor local), Sección 6.1–6.3 |
| `DEC-02` | **Plataforma de prueba** | Navegador en PC (vista escritorio y móvil); empaquetado futuro opcional con Capacitor (móvil) / Tauri (escritorio). En v0.4 escritorio sigue siendo la base; apariencia móvil y segundo plano/offline diferidos para después de cerrar el ciclo de juego. | `OPEN-01` (parcialmente resuelto), `RNF-05`, `OPEN-02` |
| `DEC-03` | **Idioma** | 100% español (interfaz, mensajes, documentación y comentarios de código). | Transversal (todo el repositorio; sin `OPEN-xx` específico) |
| `DEC-04` | **IA conversacional** | Descartada hasta completar la aplicación base. | `RES-03`, `OPEN-14` (postergado), `RNF-06` (postergado) |
| `DEC-05` | **Arte y contenido narrativo** | Arte, escenarios, personajes y diálogos 100% a cargo del cliente → arquitectura dirigida por datos (`src/content/*.json`, `public/assets/`). | `OPEN-04` (resuelto), `DEP-01`, `RNF-04` (`OPEN-06` sigue abierto para detalle visual) |
| `DEC-06` | **Cuentas y nube** | Inicio de sesión y sincronización en la nube postergados / a definir; persistencia *local-first* en IndexedDB con respaldo JSON. | `OPEN-12` (resuelto para MVP), `OPEN-13` (resuelto con respaldo JSON), `OPEN-03` (local/offline) |
| `DEC-07` | **Ciudadanos vs. Aventureros (v0.4)** | Separar ciudadanos (`guia`, `bibliotecaria`) de aventureros (party inicial de 3; hasta 5 en combate). Los ciudadanos no integran party, no van a expediciones/combates ni tienen XP de combate. Se conserva la barra inferior del Pueblo como party actual y se unifica la pestaña de Personajes subdividida en Aventureros y NPCs (`OPEN-26` resuelta). | `RF-03`, `OPEN-20`, `OPEN-26`, `personajes.json` |
| `DEC-08` | **Regla de XP exclusiva y misiones (v0.4)** | La XP de aventureros se obtiene **exclusivamente** en sesiones de concentración *(crítico)*. Misiones otorgan solo monedas y vínculo con el guía (+1 afinidad extra si se planifica vía diálogo diario opcional); se conserva botón Editar en no completadas y se permite reasignar pendientes del día anterior (`OPEN-27` resuelta). Batallas no dan XP. | `OPEN-23`, `OPEN-27` (resueltas), `RF-01.2`, `RF-02.3`, `RF-03.1` |
| `DEC-09` | **Expediciones: etiquetas, modalidades y bloqueo (v0.4)** | Sustituir `misionId` por etiqueta de actividad + nombre libre opcional (etiqueta `lectura` no da XP a Biblioteca ni vínculo con Bibliotecaria). **Temporizador:** entrada manual de minutos en múltiplos de 5 min hasta **180 min** en escritorio (slider diferido a móvil). **Cronómetro:** tiempo ascendente para duración incierta (tope recompensa 3h). Pantalla dedicada con **bloqueo de navegación** *(crítico)* e interrupción con confirmación sin penalización ni tasa de fracaso. | `RF-02.1`, `RF-02.2`, `RF-02.4`, `OPEN-24`, `OPEN-28` (resuelta) |
| `DEC-10` | **Biblioteca: Estantería vs. Mesa y XP propia (v0.4)** | Estantería = colección + añadir libro (`paginasTotales` obligatorio, barra y % de progreso). Mesa = iniciar sesión de lectura (temporizador o cronómetro con bloqueo de navegación, y al finalizar pregunta hasta qué página se leyó). Bibliotecaria saluda una vez por día al entrar a la biblioteca. Restauración por **XP propia de biblioteca**. | `RF-04.2`, `RF-04.3`, `OPEN-07`, `OPEN-08` |
| `DEC-11` | **Campaña y Combate Automático (v0.4)** | Acceso desde el pueblo a mapa de campaña secuencial con jefe final. Combate automático simple con stats (`HP`, `ATK`, `DEF`, `SPD`, `Crit%`), barras de vida y registro de ataques. Primera victoria da oro, materiales, vínculo y desbloqueo; niveles superados son repetibles sin recompensas (con aviso previo). | `RF-07` (nuevo), `RES-01` (se mantiene: sin tiempo real ni 3D), `OPEN-09` |
| `DEC-12` | **Cinemáticas e Historial (v0.4)** | Cinemáticas sin botones anterior/siguiente ni contador; avance al pulsar pantalla, modo automático y botón saltar. Historial incorpora estadísticas de tiempo por etiquetas. En fichas de aventureros se elimina tasa de finalización y recursos aportados individuales. | `OPEN-21` (resuelto en UX), `RF-05.1`, `RF-06` |

> [!TIP]
> **Repositorio creativo externo (Google Drive [`AppFocusRPG`](https://drive.google.com/drive/folders/1krVIvNIVVhdsDbjrKh4HMbDLKP2iVmkB)):** bajo `DEC-05`, toda la producción de diseño, balance, narrativa y arte del cliente se centraliza allí (`00) GUIA`, `01) CONCEPTO Y DISEÑO`, `02) PERSONAJES`, `03) MUNDO Y NIVELES`, `04) DIALOGOS Y NARRATIVA`, `05) ASSETS GENERALES` y `OTROS`). El detalle de su estructura y flujo de integración hacia `src/content/` y `public/assets/` está documentado en [README.md](../README.md#repositorio-de-contenido-y-arte-en-google-drive-appfocusrpg).

---

## 1. Análisis del Sistema de Información (`systemClassifier`)

### 1.1 Diagnóstico del Sistema de Información (Propuesta `to-be`)

El documento describe un producto nuevo (no existe un sistema previo `as-is`). El SI propuesto coordina la actividad real del usuario, un registro persistente de hábitos/lecturas y mecánicas de progresión RPG para sostener la motivación cotidiana.

| Elemento | Origen | Evidencia (`SRC-01`) | Interpretación / Derivación | Estado |
| :--- | :--- | :--- | :--- | :--- |
| **Objetivo** | Explícito | `[P5]`, `[P7]`, `[P9]`–`[P12]` | Vincular actividades reales de productividad y hábitos con sistemas de progresión JRPG/pueblo virtual, sin exigir tiempo prolongado frente a pantalla ni penalizar descansos. | Pendiente de validación |
| **Entradas** | Explícito | `[P17]`, `[P30]`, `[P46]`, `[P48]`, `[P49]` | Objetivos diarios (texto, prioridad, dificultad), selección de actividad/duración/aventureros, registro de lecturas (libro, páginas, capítulo, tiempo, reflexión opcional) y cierre/edición de tareas. | Pendiente de validación |
| **Transformación / Proceso** | Explícito | `[P17]`, `[P24]`, `[P30]`–`[P35]`, `[P48]` | Conversión de diálogo en tablero de misiones, ejecución pasiva de expediciones por temporizador (incluso bloqueado), cálculo de recompensas/XP/vínculo y actualización visual de edificios (ej. biblioteca). | Pendiente de validación |
| **Salidas** | Explícito | `[P17]`, `[P25]`, `[P33]`, `[P48]`, `[P49]` | Tablero de misiones, pantalla de resultados/recompensas, historial de actividades y tiempos, diario/colección de libros, evolución visual del pueblo y escenas/diálogos desbloqueados. | Pendiente de validación |
| **Retroalimentación / Control** | Explícito / Derivado | `[P25]`, `[P32]`, `[P35]`, `[P83]` | Notificación opcional al finalizar expedición, historial y rachas flexibles. **Derivado:** reglas de balance anti-culpa y anti-exceso (`[P83]`) actúan como control regulador del sistema. | Pendiente de validación |
| **Personas** | Explícito | `[P5]`, `[P3]` | Usuario final individual (estudia, lee, escribe, trabaja en proyectos). No se mencionan roles administrativos, moderadores ni funciones multijugador/sociales. | Pendiente de validación |
| **Datos / Registros** | Explícito | `[P25]`, `[P33]`, `[P37]`, `[P49]`, `[P81]` | Misiones, sesiones/expediciones, historial de tiempos, personajes (nivel, atributos, vínculo), estado de edificios, libros (en curso, finalizados, reflexiones) y recursos/recompensas. | Pendiente de validación |
| **Hardware / Software conocidos** | Parcial / `NO DETERMINADO` | `[P32]`, `[P67]`, `[P74]`, `[P80]` | Se menciona bloqueo de teléfono (`[P32]`, `[P74]`), implicando uso móvil, pero plataforma inicial (móvil/web/desktop) y motor gráfico quedan explícitamente abiertos (`[P67]`, `[P80]`). | `NO DETERMINADO` |
| **Límite y Entorno** | Explícito | `[P5]`, `[P32]`, `[P46]` | La actividad real (leer, estudiar, escribir) ocurre **fuera** de la aplicación (`[P46]`). El sistema no verifica externamente si el usuario realizó la tarea: opera por autodeclaración y temporizador. | Pendiente de validación |

### 1.2 Clasificación de Capacidades del SI

| Capacidad | Tipo(s) | Nivel / Decisión | Origen | Evidencia (`SRC-01`) | Justificación / Derivación | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Registro de misiones, expediciones, tiempos, lecturas y recompensas | `TPS` | Operativo (usuario individual) | Derivado | `[P17]`, `[P24]`, `[P30]`, `[P48]`, `[P81]` | Registra transacciones cotidianas estructuradas (altas, cierres, acumulados de XP, monedas y avance de lectura). | Pendiente de validación |
| Historial de actividades, tiempos dedicados, rachas flexibles y diario de colección | `MIS` | Seguimiento personal / autocontrol | Derivado | `[P10]`, `[P25]`, `[P49]`, `[P51]` | Consolida datos históricos para que el usuario revise su constancia, progreso en hábitos y recuerdos registrados. | Pendiente de validación |
| Conversaciones dinámicas asistidas por IA (etapa posterior) | `AI/experto` | No aplica aún (futuro) | Explícito | `[P84]` | Mencionado exclusivamente como exploración posterior, sujeto a políticas de privacidad y consentimiento sobre diarios privados. | Diferido / Futuro |

### 1.3 Evaluación de Prefactibilidad

> [!IMPORTANT]
> **Dictamen consolidado de prefactibilidad: `NO DETERMINADO` (con viabilidad técnica base `CONDICIONADA` favorable para el prototipo).**
> El documento conceptual es excepcionalmente sensato al proponer un **prototipo acotado** (`[P69]`–`[P78]`), lo que hace muy viable demostrar la idea. Sin embargo, faltan datos críticos de presupuesto, producción artística/narrativa y modelo de negocio para emitir un dictamen global concluyente.

| Dimensión | Dictamen | Análisis basado en evidencia (`SRC-01`) | Brechas / Datos faltantes para cerrar dictamen |
| :--- | :--- | :--- | :--- |
| **Técnica** | **`CONDICIONADA`** | El alcance del prototipo (`[P71]`–`[P77]`: diálogo guiado, tablero de misiones, temporizador con pantalla bloqueada, persistencia local, biblioteca con 3 estados visuales) es **100% realizable con tecnología estándar**. No exige 3D ni combate en tiempo real (`[P59]`). **Condiciones:** definir plataforma inicial (`[P80]`), estrategia de temporizador/notificación en segundo plano (iOS/Android imponen restricciones estrictas a procesos en background) y pipeline de assets 2D/animaciones (`[P57]`, `[P82]`). | Plataforma objetivo prioritaria (iOS, Android, Web, Desktop), requerimiento de sincronización multi-dispositivo, y volumen/formato de animaciones (sprites vs Lottie/Rive vs estáticos con transiciones). |
| **Económica** | **`NO DETERMINADO`** | El documento **no declara presupuesto, horizonte temporal, costos de desarrollo, costos de arte/ilustración ni estrategia comercial** (monetización postergada explícitamente en `[P39]` y `[P84]`). El costo principal a mediano plazo en este tipo de producto suele ser la **producción de arte anime, guion y animaciones**, no solo la programación. | Presupuesto disponible para prototipo vs producto, quién produce/financia ilustraciones y narrativa, y objetivo económico (proyecto personal/portfolio, indie pago, freemium, suscripción). |
| **Operativa** | **`CONDICIONADA`** | Muy buena alineación de diseño conductual: uso sin fricción, respeto al descanso (`[P12]`, `[P83]`) y progreso pasivo (`[P7]`). **Riesgo operativo clave:** la retención depende de que el diálogo diario no se vuelva repetitivo/tedioso (`[P51]` ya advierte necesidad de opciones rápidas) y de que las recompensas no generen culpa ni fomenten "farmear" sesiones falsas (`[P83]`). | Validación con usuarios reales mediante el prototipo (`[P78]`), definición de frecuencia de nuevos diálogos y reglas concretas de balance anti-culpa. |

---

## 2. Delimitación del Sistema y Viabilidad por Funcionalidad

Esta matriz traduce la propuesta en **3 horizontes realistas**, evaluando qué tan factible es cada bloque en software y en producción de contenido.

| Funcionalidad (`SRC-01`) | Horizonte sugerido | Viabilidad técnica (Software) | Complejidad de Arte / Contenido | Evaluación y delimitaciones concretas |
| :--- | :--- | :--- | :--- | :--- |
| **Planificación diaria con Guía (estilo Novela Visual)** (`[P15]`–`[P22]`) | **Fase 1 (Prototipo / MVP)** | **Muy Alta** | Baja–Media (1 sprite + 3–4 expresiones) | Muy fácil de construir con un árbol de diálogo estructurado y formularios integrados. **Delimitación:** incluir botón de "modo rápido" (`[P51]`) para que el usuario no tenga que leer el mismo diálogo todos los días. |
| **Tablero de misiones (prioridad, dificultad, editar/posponer sin castigo)** (`[P17]`, `[P24]`) | **Fase 1 (Prototipo / MVP)** | **Muy Alta** | Baja (UI estándar) | Lógica CRUD clásica. Recompensa escalada por dificultad/prioridad mediante tabla de balance parametrizable. |
| **Expedición / Temporizador con pantalla bloqueada + notificación** (`[P30]`–`[P35]`) | **Fase 1 (Prototipo / MVP)** | **Alta (en Native/Mobile)** / **Media-Baja (en Web/PWA)** | Media (animación corta de partida/regreso) | **Clave técnica:** no se mantiene el temporizador corriendo en CPU; se guarda `hora_inicio` + `duracion` y se programa una **notificación local del SO**. Al volver, se calcula el tiempo real transcurrido (lo que también resuelve interrupciones `[P35]`). *Limitación:* en PWA/iOS Safari las notificaciones locales programadas offline no son confiables; si bloquear el teléfono es central (`[P74]`), conviene app móvil nativa/híbrida. |
| **Progresión de aventureros (XP, niveles, atributos) + 3 personajes** (`[P33]`, `[P77]`) | **Fase 1 (Prototipo / MVP)** | **Muy Alta** | Media (ilustraciones + expresiones de 3 PJ) | Totalmente viable. Persistir estado local (SQLite) garantiza que no se pierda progreso al cerrar la app (`[P81]`). |
| **Biblioteca con 3 estados visuales + registro de lectura + vínculo** (`[P45]`–`[P51]`, `[P77]`) | **Fase 1 (Prototipo / MVP)** | **Muy Alta** | Media (1 fondo en 3 variantes: dañada, parcial, restaurada + 1 bibliotecaria) | Excelente alcance para MVP: resuelve la transformación visual sin necesidad de un editor de decoración libre. |
| **Vista del Pueblo 2D navegable por puntos interactivos** (`[P56]`, `[P77]`) | **Fase 1 (Prototipo / MVP)** | **Muy Alta** | Media (1 ilustración de fondo con hotspots) | **Delimitación clave:** empezar con **imagen ilustrada 2D con zonas clicables (hotspots)** y capas intercambiables, evitando un mapa isométrico con cámara/colisiones hasta validar el producto. |
| **Historial, estadísticas y rachas flexibles** (`[P25]`) | **Fase 2 (Expansión)** | **Muy Alta** | Baja | Sencillo sobre la base de datos de sesiones y misiones. Requiere definir fórmula exacta de "racha flexible". |
| **Sistema de vínculos profundo (escenas especiales, vestimentas, historias)** (`[P37]`–`[P38]`) | **Fase 2 (Expansión)** | **Alta** | **Alta** (mucho guion e ilustraciones/skins) | El código es simple (desbloqueos por umbral de puntos), pero el costo de guion y arte escala linealmente con cada personaje. |
| **Otros edificios (Salón de videojuegos, Taller, Academia) + decoración libre** (`[P43]`, `[P53]`) | **Fase 2 (Expansión)** | **Media–Alta** | **Muy Alta** | Si se diseña el sistema de "espacios" de forma modular desde Fase 1 (plantilla de edificio + encargado + tipo de registro), sumar edificios en código es moderado; el esfuerzo real será el arte y el diseño de cada tracker. |
| **Diálogos dinámicos con IA sobre el diario privado** (`[P84]`) | **Fase 3 (Futuro)** | **Media** (costos recurrentes de API, latencia, moderación) | Baja (contenido generado) | **Alto riesgo de privacidad y costos:** requiere backend, consentimiento explícito, cifrado/anonimización, límites de tokens por usuario y modelo de pago que sostenga el costo de API. **Fuera del MVP.** |
| **Colección ampliada / Gacha y monetización** (`[P39]`, `[P84]`) | **Fase 3 (Futuro)** | **Media–Alta** (requiere backend anti-trampa, compras in-app, compliance tiendas) | **Muy Alta** (decenas de personajes/cartas) | Si hay dinero real o gacha, **no puede ser solo local**: exige servidor autoritativo, cuentas de usuario, cumplimiento de reglas de App Store/Play Store (publicación de probabilidades, comisiones 15–30%). **Fuera del MVP.** |

---

## 3. Proceso de Negocio — Ciclo de Juego Diario (`bpmnExtractor`)

### 3.1 Alcance y Nivel
- **Modo:** `course-process` (`to-be`, nivel operacional).
- **Proceso modelado:** `Gestionar jornada de productividad y progresión RPG` (cubre el flujo principal de planificación, expedición o misión puntual, registro de lectura y recompensas).
- **Fuente:** `SRC-01` (`[P15]`–`[P51]`, `[P71]`–`[P78]`).
- **Límite explícito:** La actividad productiva real (estudiar, leer, escribir) ocurre fuera del sistema (`[P46]`) y se representa en el carril del Usuario. El diagrama Mermaid incluido abajo es una **vista previa del flujo**, no un archivo BPMN 2.0 interoperable.

### 3.2 Registro de Evidencia del Proceso

| ID | Localizador (`SRC-01`) | Hecho de proceso | Estado |
| :--- | :--- | :--- | :--- |
| `EV-01` | `[P15]`–`[P17]` | Al abrir la app por primera vez en el día, la guía inicia conversación para definir objetivos, prioridad y dificultad. | Expreso (`to-be`) |
| `EV-02` | `[P17]` | La aplicación transforma las respuestas en un tablero de misiones personales con recompensas acordes al esfuerzo. | Expreso (`to-be`) |
| `EV-03` | `[P23]` | Establecidas las misiones, el usuario vuelve al pueblo y elige aventureros, edificio (biblioteca) o diario. | Expreso (`to-be`) |
| `EV-04` | `[P23]`–`[P24]` | El usuario puede completar una tarea puntual sin temporizador, tacharla y recibir respuesta de la guía y recompensas; también puede editar, trasladar o eliminar sin castigo. | Expreso (`to-be`) |
| `EV-05` | `[P30]` | Para concentrarse, selecciona actividad, duración y uno o varios aventureros, e inicia una expedición con temporizador. | Expreso (`to-be`) |
| `EV-06` | `[P32]` | Durante la expedición el usuario trabaja fuera de la app (puede bloquear el teléfono); al terminar recibe notificación opcional. | Expreso (`to-be`) |
| `EV-07` | `[P33]` | Al regresar ve el resultado de la aventura y recibe XP (subida de nivel/atributos), monedas, materiales o ítems. | Expreso (`to-be`) |
| `EV-08` | `[P35]` | Si una sesión se interrumpe, el sistema reconoce el tiempo realmente dedicado sin borrar todo el esfuerzo. | Expreso (`to-be`) |
| `EV-09` | `[P37]` | Enviar aventureros y conversar al regresar incrementa el nivel de vínculo. | Expreso (`to-be`) |
| `EV-10` | `[P46]`–`[P48]` | En la biblioteca, el usuario selecciona un libro y tiempo, lee fuera de la app, y al volver actualiza páginas, capítulo, tiempo y reflexión opcional. | Expreso (`to-be`) |
| `EV-11` | `[P48]`–`[P49]` | Las horas de lectura restauran la biblioteca y suben el vínculo con la bibliotecaria; terminar un libro lo suma a la colección y otorga avance especial. | Expreso (`to-be`) |

### 3.3 Ficha Institucional del Proceso

- **Nombre del proceso:** Gestionar jornada de productividad y progresión RPG.
- **Objetivo:** Convertir la planificación diaria, las sesiones de concentración y los hábitos de lectura reales en progreso persistente de personajes, vínculos y restauración del pueblo (`[P5]`, `[P27]`).
- **Cliente:** Usuario final de la aplicación (`[P5]`).
- **Productos / Resultados:** Tablero de misiones actualizado, historial de sesiones/tiempos, progreso de personajes/vínculos, biblioteca restaurada y colección de libros (`[P25]`, `[P33]`, `[P49]`).
- **Proveedores e insumos:** Usuario (objetivos diarios, prioridad/dificultad, selección de duración y libro, reporte de páginas/reflexiones) (`[P17]`, `[P30]`, `[P48]`).
- **Participantes (Pools / Lanes):**
  - **Lane 1 — Usuario:** planifica, ejecuta actividad real fuera de la app, reporta avances y decide mejoras.
  - **Lane 2 — Aplicación (Guía / Pueblo / Motor de progresión):** conduce diálogo, calcula recompensas, gestiona temporizador/notificación, actualiza estado visual y persiste datos.
- **Evento inicial:** Primera apertura diaria de la aplicación (o ingreso al pueblo si ya planificó en el día — *nota: el caso de reapertura en el mismo día es `TBD`, ver `OPEN-07`*).
- **Eventos finales:** Jornada registrada con progreso persistido (misión completada/pospuesta, expedición finalizada o parcial, lectura actualizada).
- **Reglas y restricciones principales:** Sin castigo por editar/posponer/descansar (`[P12]`, `[P24]`); temporizador opcional (`[P24]`); reconocimiento parcial ante interrupción (`[P35]`).
- **Excepciones:** Interrupción temprana de expedición (`[P35]`); edición/traslado/eliminación de misión (`[P24]`); corrección de avances de lectura previos (`[P51]`).

### 3.4 Especificación del Flujo y Vista Previa (Mermaid)

> [!WARNING]
> El siguiente diagrama Mermaid es únicamente una **vista previa legible del flujo operacional** derivada de `EV-01`..`EV-11`; no sustituye un archivo BPMN 2.0 interoperable con BPMNDI.

```mermaid
flowchart TD
    Start(("Inicio: Apertura diaria de la app")) --> A1["Aplicacion: Iniciar dialogo diario con la Guia (EV-01)"]
    A1 --> U1["Usuario: Ingresar objetivos, prioridad y dificultad (EV-01)"]
    U1 --> A2["Aplicacion: Generar tablero de misiones y recompensas (EV-02)"]
    A2 --> G1{"Modo de actividad elegido"}

    %% Rama 1: Mision puntual sin temporizador
    G1 -->|"Tarea puntual sin temporizador (EV-04)"| U2["Usuario: Realizar actividad real y tachar/editar/posponer tarea"]
    U2 --> G2{"Estado de la tarea"}
    G2 -->|"Completada"| A3["Aplicacion: Mostrar respuesta de Guia y otorgar recompensas (EV-04)"]
    G2 -->|"Editada / Pospuesta / Eliminada"| A4["Aplicacion: Actualizar tablero sin penalizacion (EV-04)"]

    %% Rama 2: Expedicion de concentracion
    G1 -->|"Expedicion de concentracion (EV-05)"| U3["Usuario: Elegir actividad, duracion y aventureros"]
    U3 --> A5["Aplicacion: Iniciar temporizador y animacion de partida (EV-05)"]
    A5 --> U4["Usuario: Trabajar fuera de la app con pantalla bloqueada o en 2do plano (EV-06)"]
    U4 --> G3{"Finalizacion de sesion"}
    G3 -->|"Tiempo cumplido"| A6["Aplicacion: Enviar notificacion opcional y mostrar regreso completo (EV-06, EV-07)"]
    G3 -->|"Interrumpida antes de tiempo"| A7["Aplicacion: Calcular recompensa proporcional al tiempo real (EV-08)"]
    A6 --> A8["Aplicacion: Acreditar XP, recursos y vinculo de aventureros (EV-07, EV-09)"]
    A7 --> A8

    %% Rama 3: Biblioteca / Habito de lectura
    G1 -->|"Sesion de lectura en Biblioteca (EV-10)"| U5["Usuario: Elegir libro y duracion, y leer fuera de la app"]
    U5 --> U6["Usuario: Registrar paginas, capitulo, tiempo y reflexion opcional (EV-10)"]
    U6 --> G4{"Libro finalizado?"}
    G4 -->|"No (en curso)"| A9["Aplicacion: Actualizar progreso de restauracion y vinculo con Bibliotecaria (EV-11)"]
    G4 -->|"Si (completado)"| A10["Aplicacion: Incorporar libro a coleccion y otorgar avance especial (EV-11)"]

    A3 --> Persist["Aplicacion: Persistir historial, progreso y estado visual del pueblo"]
    A4 --> Persist
    A8 --> Persist
    A9 --> Persist
    A10 --> Persist
    Persist --> End(("Fin: Progreso guardado"))
```

---

## 4. Registro de Requisitos (`requirementsExtractor`)

### 4.1 Fuentes y Alcance
- **Fuente única:** `SRC-01` — *Aplicación de productividad RPG — Documento conceptual de diseño v0.1* (Diciembre 2026).
- **Alcance MVP (`[P69]`–`[P78]`):** Diálogo diario con guía, tablero de misiones, pueblo (1 vista), expedición con temporizador en segundo plano, 3 personajes con persistencia de nivel/vínculo y biblioteca con 3 estados visuales.
- **Fuera de alcance MVP (`[P39]`, `[P53]`, `[P84]`):** Otros edificios (salón de videojuegos, taller, academia), colección gacha, monetización, IA conversacional sobre diarios.

### 4.2 Requisitos Funcionales (`RF`)

| ID | Nivel / Padre | Enunciado | Origen | Derivación / Validación | Evidencia (`SRC-01`) | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `RF-01` | Global | Gestionar la planificación diaria y el tablero personal de misiones. | Explícito | — | `[P15]`–`[P24]` | Pendiente de validación |
| `RF-01.1` | Detallado (`RF-01`) | Conducir una interacción conversacional inicial diaria con la guía para capturar objetivos, prioridad y dificultad. | Explícito | — | `[P15]`–`[P17]`, `[P72]` | Pendiente de validación |
| `RF-01.2` | Detallado (`RF-01`) | Generar el tablero de misiones personales con recompensas diferenciadas según el esfuerzo/dificultad estimados. | Explícito | Fórmula de cálculo de recompensas es `TBD` (`OPEN-08`). | `[P17]`, `[P35]` | Pendiente de validación |
| `RF-01.3` | Detallado (`RF-01`) | Permitir marcar misiones como completadas (con o sin temporizador), editarlas, trasladarlas o eliminarlas sin castigo. | Explícito | — | `[P23]`–`[P24]` | Pendiente de validación |
| `RF-02` | Global | Gestionar expediciones de concentración asociadas a actividades reales. | Explícito | — | `[P30]`–`[P35]` | Pendiente de validación |
| `RF-02.1` | Detallado (`RF-02`) | Permitir configurar una expedición seleccionando actividad, duración y uno o varios aventureros. | Explícito | Límite máximo de aventureros por expedición es `TBD` (`OPEN-09`). | `[P30]`, `[P73]` | Pendiente de validación |
| `RF-02.2` | Detallado (`RF-02`) | Mantener el avance del temporizador de expedición con la app en segundo plano o el dispositivo bloqueado y emitir notificación opcional al finalizar. | Explícito | — | `[P32]`, `[P74]` | Pendiente de validación |
| `RF-02.3` | Detallado (`RF-02`) | Mostrar la pantalla de regreso con narración breve y acreditar recompensas (XP, monedas, materiales, ítems). | Explícito | — | `[P33]`–`[P34]`, `[P75]` | Pendiente de validación |
| `RF-02.4` | Detallado (`RF-02`) | Reconocer el tiempo realmente dedicado si una expedición se interrumpe antes de concluir. | Explícito | Umbral mínimo o regla de proporcionalidad es `TBD` (`OPEN-09`). | `[P35]` | Pendiente de validación |
| `RF-03` | Global | Administrar personajes aventureros, su progresión y el sistema de vínculos. | Explícito | — | `[P33]`, `[P36]`–`[P38]` | Pendiente de validación |
| `RF-03.1` | Detallado (`RF-03`) | Persistir nivel, experiencia y atributos de cada aventurero entre sesiones. | Explícito | — | `[P33]`, `[P75]`, `[P81]` | Pendiente de validación |
| `RF-03.2` | Detallado (`RF-03`) | Registrar y aumentar el nivel de vínculo con cada personaje mediante expediciones, conversaciones y eventos de historia. | Explícito | — | `[P37]`–`[P38]`, `[P76]` | Pendiente de validación |
| `RF-03.3` | Detallado (`RF-03`) | Desbloquear contenidos (diálogos especiales, ilustraciones, expresiones, historias o vestimentas) al alcanzar umbrales de vínculo. | Explícito | Alcance en MVP vs Fase 2 es `TBD` (`OPEN-05`). | `[P38]` | Pendiente de validación |
| `RF-04` | Global | Gestionar el pueblo y sus espacios especializados de hábitos. | Explícito | — | `[P42]`–`[P53]` | Pendiente de validación |
| `RF-04.1` | Detallado (`RF-04`) | Presentar una vista principal del pueblo 2D con navegación interactiva hacia edificios y personajes. | Explícito | — | `[P56]`, `[P61]`, `[P77]` | Pendiente de validación |
| `RF-04.2` | Detallado (`RF-04`) | Gestionar la Biblioteca: seleccionar libro, registrar avance (páginas, capítulo, tiempo, reflexión opcional), corregir avances y consultar libros en curso/finalizados. | Explícito | — | `[P46]`–`[P51]`, `[P76]` | Pendiente de validación |
| `RF-04.3` | Detallado (`RF-04`) | Evolucionar visualmente el estado de la biblioteca (en prototipo: dañada, parcialmente restaurada y recuperada) a partir de las horas y libros completados. | Explícito | Umbrales de cambio de estado son `TBD` (`OPEN-08`). | `[P48]`–`[P49]`, `[P77]` | Pendiente de validación |
| `RF-05` | Global | Consultar historial de actividades, tiempos y rachas flexibles. | Explícito | — | `[P25]` | Pendiente de validación |
| `RF-05.1` | Detallado (`RF-05`) | Mostrar historial de actividades realizadas, tiempo dedicado y objetivos completados. | Explícito | — | `[P25]` | Pendiente de validación |
| `RF-05.2` | Detallado (`RF-05`) | Calcular rachas flexibles con bonificaciones moderadas que no eliminen progreso acumulado al descansar. | Explícito | Definición exacta de racha flexible es `TBD` (`OPEN-10`). | `[P25]` | Pendiente de validación |
| `RF-06` | Global | Presentar diálogos en formato novela visual con opciones rápidas opcionales. | Explícito | — | `[P51]`, `[P57]`, `[P62]` | Validado en v0.4 (`DEC-12`) |
| `RF-07` | Global | Gestionar campaña secuencial y combate automático por estadísticas (`HP`, `ATK`, `DEF`, `SPD`, `Crit%`) con recompensa única en primera victoria. | Acordado (v0.4) | Basado en `Informe_Revision_Pre-MVP_v0.4.docx` (`DEC-11`). | `Informe v0.4 §6` | Aprobado para implementar |

### 4.3 Requisitos No Funcionales (`RNF`)

| ID | Categoría | Enunciado / Medida | Alcance | Origen | Derivación / Validación | Evidencia (`SRC-01`) | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `RNF-01` | Producto (Fiabilidad) | Conservar de forma persistente sesiones, progreso, misiones, vínculos y diario incluso si se cierra la aplicación. Medida de recuperación/pérdida: `TBD` (`OPEN-12`). | Global | Explícito | — | `[P75]`, `[P81]` | Pendiente de validación |
| `RNF-02` | Producto (Usabilidad) | Permitir resolver interacciones rutinarias con 2 o 3 opciones rápidas sin forzar diálogos extensos. Escala observable (ej. tiempo de registro): `TBD` (`OPEN-07`). | Diálogos / Biblioteca | Explícito | — | `[P7]`, `[P51]` | Pendiente de validación |
| `RNF-03` | Producto (Eficiencia / Operación pasiva) | Soportar ejecución de expediciones en segundo plano o con pantalla bloqueada sin requerir pantalla encendida ni interacción continua. Consumo energético máximo: `TBD`. | Expediciones | Explícito | — | `[P7]`, `[P32]`, `[P74]` | Pendiente de validación |
| `RNF-04` | Producto (Estética / UI) | Presentar experiencia visual 2D de estética anime (escenas ilustradas, sprites con expresiones/poses y animaciones cortas). Resolución/FPS objetivo: `TBD` (`OPEN-04`). | Global | Explícito | — | `[P5]`, `[P56]`–`[P59]` | Pendiente de validación |
| `RNF-05` | Producto (Portabilidad / Plataforma) | Plataforma(s) objetivo (móvil iOS/Android, web, desktop): `TBD` (`OPEN-01`). | Global | Explícito | Abierto por definición del documento. | `[P67]`, `[P80]` | `TBD` |
| `RNF-06` | Externo (Privacidad / Ético) | Proteger las reflexiones privadas del diario y exigir consentimiento explícito antes de utilizarlas si en el futuro se incorpora IA. Normativa aplicable (ej. GDPR/LPDP): `TBD` (`OPEN-14`). | Diario / IA futura | Explícito | Aplica si se activa Fase 3 con IA; buena práctica de privacidad local desde Fase 1. | `[P84]` | Pendiente de validación |

### 4.4 Reglas de Negocio (`RN`), Restricciones (`RES`) y Dependencias (`DEP`)

| ID | Tipo | Enunciado | Origen | Evidencia (`SRC-01`) | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `RN-01` | `RN` | El progreso virtual debe derivar de actividades reales declaradas o temporizadas por el usuario. | Explícito | `[P5]`, `[P9]` | Pendiente de validación |
| `RN-02` | `RN` | El sistema no debe penalizar ni castigar al usuario por descansar, tomarse un día libre, editar, trasladar o eliminar tareas. | Explícito | `[P12]`, `[P24]`, `[P25]`, `[P83]` | Pendiente de validación |
| `RN-03` | `RN` | El uso de temporizador no es obligatorio para completar misiones. | Explícito | `[P24]` | Pendiente de validación |
| `RN-04` | `RN` | Una expedición interrumpida debe reconocer el tiempo efectivamente dedicado sin descartar todo el esfuerzo. | Explícito | `[P35]` | Pendiente de validación |
| `RN-05` | `RN` | El sistema de recompensas no debe incentivar sesiones excesivas o poco saludables. | Explícito | `[P83]` | Pendiente de validación |
| `RN-06` | `RN` | Completar un libro otorga una bonificación especial al nivel de la biblioteca y al vínculo con la bibliotecaria, además del registro en la colección. | Explícito | `[P49]` | Pendiente de validación |
| `RES-01` | `RES` | No se requiere movimiento libre en 3D ni sistema de combate en tiempo real. | Explícito | `[P59]` | Pendiente de validación |
| `RES-02` | `RES` | El primer prototipo se acota a 1 vista de pueblo, 1–2 vistas de biblioteca, 3 personajes y pocas animaciones. | Explícito | `[P77]` | Pendiente de validación |
| `RES-03` | `RES` | Monetización, sistema gacha e integración de IA quedan fuera de la definición inicial. | Explícito | `[P39]`, `[P84]` | Pendiente de validación |
| `DEP-01` | `DEP` | Disponibilidad de recursos gráficos (fondos, sprites con expresiones, estados de biblioteca) y guiones narrativos para el prototipo. | Explícito | `[P82]` | Pendiente de validación |
| `DEP-02` | `DEP` | Permisos de notificaciones del sistema operativo del dispositivo del usuario para avisos de fin de expedición. | Derivado | `[P32]`, `[P74]` | Pendiente de validación |

### 4.5 Control de Cobertura
- **Cobertura de `SRC-01`:** 100% de las 6 secciones textuales analizadas (`[P1]`–`[P84]`). Las 13 imágenes embebidas se contabilizaron como referencias visuales de dirección artística (pendiente confirmar con el cliente si son mockups definitivos o referencias de inspiración).
- **Elementos bloqueantes antes de pasar a arquitectura/desarrollo:** Plataforma objetivo (`OPEN-01`), proveedor de arte/narrativa (`OPEN-04`), persistencia local vs nube (`OPEN-12`) y presupuesto/plazo del prototipo (`OPEN-17`).

---

## 5. Guía de Preguntas para Reuniones con el Cliente

Organizadas en 5 bloques para priorizar decisiones en las primeras 1–2 reuniones de descubrimiento.

### Bloque A — Plataforma, Dispositivos y Uso Real
- **`OPEN-01` (Bloqueante):** ¿En qué plataforma querés probar primero el prototipo: **Android, iOS, Web o PC/Desktop**? *(Nota clave: si el usuario bloquea el teléfono durante la expedición y espera una notificación confiable, una app móvil nativa/híbrida es muy superior a una web/PWA).*
- **`OPEN-02`:** ¿El usuario va a usar la app en **un solo dispositivo** (ej. su celular) o espera abrirla también desde la PC mientras estudia/escribe y ver el progreso sincronizado?
- **`OPEN-03`:** ¿La aplicación debe funcionar **100% offline** (sin conexión a internet) para registrar misiones, lecturas y expediciones?

### Bloque B — Arte, Animación y Narrativa (Mayor riesgo de costo/tiempo)
- **`OPEN-04` (Bloqueante):** ¿Quién va a producir las ilustraciones (pueblo, biblioteca en 3 estados, 3 personajes con expresiones) y los diálogos del prototipo? ¿Ya contás con ilustrador/guionista, assets propios, placeholders o se debe presupuestar arte aparte?
- **`OPEN-05`:** Las 13 imágenes del documento conceptual, ¿son referencias de estilo/inspiración o prototipos de interfaz que querés replicar fielmente?
- **`OPEN-06`:** Respecto a las animaciones cortas (`[P57]`), ¿para el prototipo alcanza con transiciones suaves de sprites/expresiones (estilo novela visual clásica) o se requieren animaciones cuadro a cuadro / Live2D / Spine / Rive?

### Bloque C — Reglas de Negocio, Balance y Experiencia "Sin Culpa"
- **`OPEN-07`:** ¿Qué ocurre si el usuario abre la app **por segunda vez en el mismo día**? ¿Va directo al pueblo sin repetir el diálogo de la guía? ¿Cómo imagina el "modo rápido" (`[P51]`) para días con poco tiempo?
- **`OPEN-08`:** ¿Tenés alguna referencia inicial de **ritmo de progreso** para el prototipo? Por ejemplo: ¿cuántas horas de lectura deberían restaurar la biblioteca del estado 1 al estado 2 y al estado 3?
- **`OPEN-09`:** En las expediciones: ¿cuántos aventureros se pueden enviar juntos como máximo? Si se interrumpe una sesión de 60 minutos a los 5 minutos vs a los 40 minutos, ¿hay un tiempo mínimo (ej. 5 min) para recibir recompensa parcial?
- **`OPEN-10`:** ¿Cómo definimos una **"racha flexible"** (`[P25]`) y el **tope anti-exceso** (`[P83]`)? Ejemplos a validar: ¿tope diario de XP, rendimientos decrecientes tras X horas, o "días de descanso" que congelan la racha sin romperla?
- **`OPEN-11`:** Para la Biblioteca, ¿los libros se cargan solo manualmente (título + páginas) o te interesaría buscarlos automáticamente por título/ISBN usando una API externa (ej. Google Books / Open Library)?

### Bloque D — Datos, Cuentas, Privacidad e IA Futura
- **`OPEN-12` (Bloqueante):** Para el prototipo, ¿alcanza con guardar todo **localmente en el dispositivo** (sin login ni servidor, estilo juego offline), o necesitás cuentas de usuario y respaldo en la nube desde el día 1?
- **`OPEN-13`:** ¿El usuario debería poder exportar/respaldar su diario de lecturas e historial (ej. JSON/Markdown/CSV) para no perder sus recuerdos si cambia de teléfono?
- **`OPEN-14`:** Pensando en la etapa futura con IA (`[P84]`): ¿las reflexiones del diario serían siempre opt-in (el usuario marca qué puede leer la IA) y se procesan vía API externa en la nube, o buscás privacidad estricta local?

### Bloque E — Alcance, Presupuesto, Plazos y Visión Comercial
- **`OPEN-15`:** ¿Cuál es el **objetivo concreto del primer prototipo**? ¿Uso personal tuyo, prueba con un grupo cerrado de 10–30 testers, o demo para buscar financiamiento/publicadores?
- **`OPEN-16`:** ¿Qué fecha objetivo o ventana de tiempo tenés en mente para tener el prototipo funcionando en tu dispositivo?
- **`OPEN-17` (Bloqueante):** ¿Cuál es el rango de presupuesto o esquema de trabajo esperado (desarrollo iterativo por hitos, MVP cerrado, colaboración)?
- **`OPEN-18`:** Pensando a futuro (aunque no se implemente hoy), ¿inclinás el modelo de negocio hacia **app de pago único (indie), suscripción sin gacha, o freemium con cosméticos/personajes**? *(Esto impacta si luego habrá que montar backend autoritativo anti-trampa).*

---

## 6. Exploración de Stacks Tecnológicos Posibles (Alternativas del Analista)

> [!TIP]
> **Criterio arquitectónico clave para este proyecto:** Según `SRC-01 [P59]` y `[P67]`, **no hay mundo 3D ni combate en tiempo real**; el corazón del producto es **UI de productividad (listas, formularios, diario de lectura, historial) + escenas 2D tipo Novela Visual / cartas + temporizador en segundo plano**.
> Por eso, un **framework de aplicaciones con buena capa de gráficos/animación 2D** suele ser más ágil, liviano y mantenible que un motor de videojuegos pesado (Unity/Unreal), salvo que a futuro quieras mecánicas jugables complejas dentro del pueblo.

### 6.1 Comparativa de Stacks de Desarrollo y Despliegue

| Alternativa | Stack Frontend / Cliente | Motor 2D / Animaciones | Plataformas que cubre | Base de Datos y Backend | Despliegue / Hosting | Pros y Contras para este proyecto |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Opción A: React Native (Expo)** *(Recomendada para MVP Mobile-first)* | **TypeScript + React Native (Expo)** | **Reanimated + Rive / Lottie** (o Skia para capas del pueblo) | **Android, iOS** (y Web básica con Expo Web) | **Local:** SQLite (`expo-sqlite` + Drizzle ORM). **Nube (opcional F2):** Supabase (PostgreSQL + Auth). | **EAS Build** → Google Play / TestFlight / App Store. | **Pros:** Excelente para formularios, diario y listas; notificaciones locales nativas confiables con pantalla bloqueada (`expo-notifications`); ecosistema enorme en JS/TS; bajo consumo de batería.<br>**Contras:** Si en el futuro querés un pueblo isométrico muy complejo con física o minijuegos, es menos natural que Godot/Flutter+Flame. |
| **Opción B: Flutter + Flame / Rive** *(Mejor balance Mobile + Desktop + 2D)* | **Dart + Flutter** | **Rive** (animaciones vectoriales/personajes) y/o **Flame** (motor 2D embebido en widgets) | **Android, iOS, Windows, macOS, Linux, Web** (1 sola base de código) | **Local:** SQLite (`Drift` o `Isar`). **Nube (opcional F2):** Supabase o Firebase. | Tiendas móviles + instaladores desktop (MSIX/DMG) + Firebase Hosting/Vercel (web). | **Pros:** Renderizado propio a 60–120 FPS (ideal para estética RPG cuidada); combina UI de productividad nítida con un motor 2D real (`Flame`) en la misma pantalla; multiplataforma real.<br>**Contras:** Requiere equipo con experiencia en Dart/Flutter; Flutter Web es más pesado que React web. |
| **Opción C: Web-first (React / Vite) + Capacitor o Tauri** *(Menor barrera de entrada y costo inicial)* | **TypeScript + React (Vite o Next.js)** + Tailwind CSS | **Framer Motion / Rive / PixiJS** (escenas 2D) | **Web / PWA**, **Desktop** (vía Tauri/Electron), **Mobile** (vía Capacitor) | **Local:** IndexedDB (`Dexie.js`) o SQLite en Capacitor/Tauri. **Nube:** Supabase / Neon (PostgreSQL). | **Web:** Vercel / Cloudflare Pages (gratis en MVP). **Mobile:** Capacitor → tiendas. | **Pros:** Iteración rapidísima; podés compartir un link al cliente en días para probar el flujo; muy fácil de mantener.<br>**Contras:** **Riesgo importante en iOS PWA** con notificaciones locales offline/pantalla bloqueada (requiere empaquetar con Capacitor para resolverlo bien en móvil). |
| **Opción D: Motor de Videojuegos (Godot 4)** *(Solo si el foco futuro es "juego primero")* | **Godot 4** (GDScript o C#) | **Nativo 2D** (nodos, shaders, partículas, mapas isométricos, Dialogue Manager) | **Android, iOS, Windows, macOS, Web** | **Local:** SQLite (plugin GDExtension) o JSON/Resource local. **Nube:** Supabase / Nakama / backend REST propio. | Exportadores nativos de Godot a tiendas y desktop (Steam/itch.io). | **Pros:** Sensación 100% de videojuego JRPG, animaciones, partículas y futuro mapa isométrico triviales; Open Source sin royalties (a diferencia de Unity).<br>**Contras:** Construir pantallas de productividad (inputs de texto largos para diario, listas editables, accesibilidad, teclados móviles, notificaciones en segundo plano) es mucho más trabajoso y propenso a fricción UX que en Flutter o React Native. |

### 6.2 Opciones de Base de Datos y Estrategia de Persistencia

| Estrategia | Motor sugerido | Cuándo elegirla | Costo inicial de infraestructura |
| :--- | :--- | :--- | :--- |
| **1. Local-First (Sin servidor en MVP)** | **SQLite** (en Mobile/Desktop) o **IndexedDB** (en Web) | **Ideal para el Prototipo (Fase 1).** Cero costo de servidor, funciona 100% offline, privacidad total del diario de lectura, y responde al requisito `[P81]` sin fricción de registro/login. | **\$0 / mes** |
| **2. Local-First + Sincronización en la Nube (Híbrido)** | **SQLite local + Supabase (PostgreSQL)** o **PowerSync / WatermelonDB** | **Ideal para Fase 2 (Multi-dispositivo).** El usuario usa la app offline sin latencia y sincroniza su progreso entre celular y PC cuando hay conexión. | Free tier (\$0) en pruebas → ~\$25/mes al escalar |
| **3. Backend Autoritativo + Base Relacional** | **PostgreSQL** + API (Node.js/NestJS, FastAPI o Go) + Redis | **Solo necesario en Fase 3** si incorporás **monetización/gacha**, funciones sociales o **proxy seguro para IA** (para no exponer API keys en el cliente y evitar trampas). | Variable según tráfico y consumo de tokens IA |

### 6.3 Recomendación Preliminar para Conversar con el Cliente
1. **Si el foco del prototipo es el celular (bloquear pantalla + notificación, `[P74]`):** arrancar con **Opción A (Expo / React Native + SQLite local)** o **Opción B (Flutter + Drift SQLite local)**, ambos sin servidor en Fase 1 y con **escenas 2D ilustradas + transiciones de sprites (estilo Novela Visual)**.
2. **Si el cliente quiere probarlo primero desde la computadora y compartir un enlace rápido:** arrancar con **Opción C (React + Vite + Dexie/Supabase)** sabiendo que para el salto a móvil real con notificaciones offline se empaquetará con **Capacitor**.
3. **Evitar Unity/Godot en Fase 1** a menos que el cliente confirme que quiere priorizar minijuegos, exploración libre o efectos visuales avanzados por encima de la agilidad como app de productividad diaria.

**Estado (v0.2):** adoptada parcialmente → ver `DEC-01` / `DEC-02`.
