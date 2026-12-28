# Esquema de Base de Datos y Modelado para `dbdiagram.io`

Documentación canónica del modelo de datos de **App Focus RPG**, alineada 1:1 con `src/domain/tipos.ts`, `src/db/baseDatos.ts` (`BaseDatosFocus` **v3**), `src/db/operaciones.ts` y los archivos dirigidos por datos de `src/content/*.json`.

> [!NOTE]
> El prototipo MVP es **100% *local-first*** sobre **IndexedDB (`Dexie.js`)** (`DEC-01`, `DEC-06`, `OPEN-12`). En esta documentación se presenta la traducción relacional exacta (convención `snake_case`) para visualizar el esquema en **[dbdiagram.io](https://dbdiagram.io/d)** y preparar una futura migración a **PostgreSQL / SQLite** en nube (`OPEN-02`, `OPEN-03`).

---

## 1. Inventario de Entidades, Enums y Recursos del Dominio

### 1.1 Tablas Relacionales vs. Equivalente en Dexie (`BaseDatosFocus` v3)

| Tabla SQL (`snake_case`) | Store / Tipo Dexie (`camelCase`) | Versión Dexie | Clave Primaria (PK) | Índices Dexie actuales | Relaciones / FKs en modelo relacional | Trazabilidad (`RF` / `RN` / `OPEN` / `DEC`) |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `estado_jugador` | `estadoJugador` (`EstadoJugador`) | v2 *(ampliado en v3)* | `id` (`varchar`, ej. `'principal'`) | `id` | Ninguna (registro singleton en MVP) | `OPEN-07`, `OPEN-22`, `RNF-02`, `T-28`, `DEC-10` |
| `recursos_jugador` | `recursos` (`Recursos`) | v1 | `id` (`varchar`, ej. `'principal'`) | `id` | Ninguna (registro singleton en MVP) | `RF-02.3`, `RNF-01`, `OPEN-09` |
| `personajes` | `personajes` (`Personaje`) | v1 | `id` (`varchar`, `'guia'` / `'aventurera'` / `'bibliotecaria'`) | `id` | 1:N hacia `expedicion_personajes.personaje_id` | `RF-03`, `OPEN-09`, `DEC-05`, `DEC-11` |
| `misiones` | `misiones` (`Mision`) | v1 | `id` (`int`, autoincremental) | `++id, fecha, estado` | 1:N opcional hacia `expediciones.mision_id` | `RF-01`, `RN-02`, `RN-03`, `RNF-01` |
| `expediciones` | `expediciones` (`Expedicion`) | v1 | `id` (`int`, autoincremental) | `++id, estado, iniciadaEn` | N:1 opcional a `misiones.id` (`ON DELETE SET NULL`); 1:N hacia `expedicion_personajes.expedicion_id` | `RF-02`, `RN-04`, `RN-05`, `RNF-03`, `OPEN-03`, `OPEN-09`, `OPEN-10` |
| `expedicion_personajes` | *(embebido en `Expedicion.personajesIds: string[]`)* | v1 (implícita) | PK compuesta `(expedicion_id, personaje_id)` | *(consulta por `personaje_id` en SQL)* | N:1 a `expediciones.id` (`ON DELETE CASCADE`); N:1 a `personajes.id` | `RF-02.1`, `RF-03.2`, `OPEN-09` |
| `libros` | `libros` (`Libro`) | v1 | `id` (`int`, autoincremental) | `++id, estado` | 1:N hacia `registros_lectura.libro_id` | `RF-04.2`, `RF-04.3`, `RN-06`, `OPEN-11`, `DEC-10` |
| `registros_lectura` | `registrosLectura` (`RegistroLectura`) | v1 | `id` (`int`, autoincremental) | `++id, libroId, fecha` | N:1 a `libros.id` (`ON DELETE CASCADE`) | `RF-04.2`, `RF-05`, `RN-06`, `RNF-06`, `OPEN-11` |
| `edificios` | `edificios` (`Edificio`) | v1 *(ampliado en v3)* | `id` (`varchar`, ej. `'biblioteca'`) | `id, tipo` | Ninguna en MVP (agregado recalculado desde `libros` y `registros_lectura`) | `RF-04.3`, `RN-06`, `OPEN-08`, `DEC-10` |
| `progreso_campana` | `progresoCampana` (`ProgresoCampana`) | **v3** | `nivel_id` (`varchar`, ej. `'nivel-1'`) | `nivelId` | Ninguna en MVP (referencia lógica a `src/content/campana.json`) | `DEC-11`, `RF-07`, `T-33`, `T-34` |

> **Notas sobre consistencia con `src/db/operaciones.ts`:**
> - En `estado_jugador`:
>   - `nombre_jugador` (`Dexie: nombreJugador`, `varchar(40) nullable`, trazabilidad `OPEN-22`, `T-28`) almacena el nombre local del protagonista; se valida con `validarNombreJugador` en `guardarNombreJugador` y en la importación de respaldos JSON.
>   - `ultima_visita_biblioteca_fecha` (`Dexie: ultimaVisitaBibliotecaFecha`, `varchar(10) nullable`, trazabilidad `DEC-10`, `OPEN-07`) registra la fecha local (`AAAA-MM-DD`) del último saludo diario en la Biblioteca mediante `registrarVisitaBibliotecaDiaria`.
> - En `libros`, `crearLibro` exige `paginas_totales` (`paginasTotales`) entero `>= 1` en todas las altas nuevas (`DEC-10`), mientras el tipo TypeScript y `validarRespaldo` conservan la propiedad opcional por retrocompatibilidad con respaldos v1/v2.
> - En `edificios`, `xp` (`xp?: number`) almacena la experiencia propia de restauración de la biblioteca calculada por `calcularXpBiblioteca` (minutos, páginas leídas y libros completados) y se persiste en cada ejecución de `recalcularYGuardarBiblioteca`.
> - En `progreso_campana` (**v3**), `registrarResultadoCombateCampana` valida que el nivel exista en `campana.json` y que todos los participantes pertenezcan al rol `'aventurero'`, incrementa `intentos` en cada combate y acredita `monedas`, `materiales` y `puntosVinculo` únicamente en la primera victoria (sin otorgar XP).
> - Al eliminar un libro (`eliminarLibro`), se borran en cascada sus sesiones en `registrosLectura` y se recalcula el estado y la `xp` de `edificios` (`biblioteca`).
> - En `expediciones`, `materialesGanados` y `puntosVinculoGanados` son opcionales en la interfaz TypeScript por compatibilidad con registros heredados, aunque `iniciarExpedicion` y `finalizarExpedicion` siempre persisten valores numéricos (`0` o el monto acreditado).
> - En `registros_lectura`, `creadoEn` es opcional en la interfaz TypeScript por compatibilidad con registros previos, aunque `registrarSesionLectura` siempre persiste `Date.now()`.
> - Las operaciones de cierre (`completarMisionSinTemporizador`, `finalizarExpedicion`, `completarLibro`, `registrarResultadoCombateCampana`) son atómicas mediante transacciones de lectura/escritura.

### 1.2 Enums del Dominio (`src/domain/tipos.ts`)

| Enum SQL / DBML | Tipo TypeScript | Valores permitidos | Uso |
| :--- | :--- | :--- | :--- |
| `prioridad_mision` | `Prioridad` | `'normal'`, `'del_dia'` | `misiones.prioridad` |
| `dificultad_mision` | `Dificultad` | `'baja'`, `'media'`, `'alta'` | `misiones.dificultad` |
| `estado_mision` | `EstadoMision` | `'pendiente'`, `'completada'`, `'pospuesta'` | `misiones.estado` |
| `estado_expedicion` | `EstadoExpedicion` | `'activa'`, `'completada'`, `'interrumpida'` | `expediciones.estado` |
| `rol_personaje` | `RolPersonaje` | `'guia'`, `'aventurero'`, `'bibliotecaria'` | `personajes.rol` |
| `estado_libro` | `EstadoLibro` | `'leyendo'`, `'completado'` | `libros.estado` |
| `estado_visual_edificio` | `EstadoVisualEdificio` | `'danada'`, `'parcial'`, `'recuperada'` | `edificios.estado_visual` |
| `tipo_edificio` | `Edificio['tipo']` | `'biblioteca'` | `edificios.tipo` |

*(En TypeScript con `erasableSyntaxOnly: true` se implementan como uniones literales de texto, sin usar `enum` nativo.)*

### 1.3 Respaldo JSON Versionado y Contenido Dirigido por Datos

- **Respaldo JSON (`Respaldo` en `src/domain/tipos.ts` y `src/db/respaldo.ts`):** cumple `OPEN-13` y `DEC-06`. Estructura exportable/importable con:
  - `version: 1` (validado estrictamente en importación).
  - `exportadoEn: string` (marca temporal ISO 8601).
  - `datos`: colecciones completas `misiones`, `expediciones`, `personajes`, `libros`, `registrosLectura`, `edificios`, `recursos`, más `estadoJugador?` y `progresoCampana?` *(opcionales para mantener retrocompatibilidad con respaldos exportados en esquemas v1/v2)*.
- **Metadatos estáticos dirigidos por datos (`src/content/*.json`, `DEC-05`):** no se duplican en IndexedDB; se leen en tiempo de ejecución para inicializar o parametrizar reglas y presentación:
  - `src/content/balance.json`: reglas numéricas parametrizables sujetas a `OPEN-08`, `OPEN-09` y `OPEN-10` (XP/monedas por dificultad, `multiplicadorPrioridadDelDia: 1.5`, parámetros de expedición como `maxAventurerosPorExpedicion: 3` y `topeMinutosDiariosRecompensaPlena: 240`, progresión de nivel/vínculo, umbrales y XP de la biblioteca bajo `biblioteca.xp`, parámetros de combate automático bajo `combate`, racha flexible y `recursosIniciales: { monedas: 0, materiales: 0 }`).
  - `src/content/personajes.json`: catálogo base de los 3 personajes (`guia`, `aventurera`, `bibliotecaria`), incluyendo metadatos de presentación (`sprite`, `descripcion`) y `estadisticasBase` (`hp`, `atk`, `def`, `spd`, `critPct`) exclusivamente para combatientes con `rol === 'aventurero'` (`aventurera`).
  - `src/content/campana.json`: catálogo secuencial de 5 niveles de campaña en español (`nivel-1` a `nivel-5`, incluyendo jefe final `senor-orco`), enemigos con sus estadísticas de combate y `recompensaPrimeraVictoria`.
  - `src/content/edificios.json`: definición de la `biblioteca` con `estadoInicial: 'danada'`, `nombre` y el mapa de `estados` (`etiqueta`, `fondo`) no persistidos en BD.
  - `src/content/dialogos.json`: líneas provisionales por evento narrativo (incluido `saludoBibliotecaDiario` para la `bibliotecaria`) con guiones definitivos a cargo del cliente.

### 1.4 Normalización Futura (Migración a PostgreSQL / SQLite en Nube)

Si el proyecto avanza a una **Fase 2/3 con cuentas y sincronización multi-dispositivo** (`OPEN-02`, `OPEN-03`):
- Desacoplar el arreglo JSON `estado_jugador.eventos_vistos_ids` en una tabla relacional `eventos_vistos` con clave compuesta `(estado_jugador_id, evento_id)` y columna `visto_en bigint` para permitir sincronización por evento sin conflictos de fusión.
- Incorporar una tabla `usuarios` y la clave foránea `usuario_id` (con políticas RLS en PostgreSQL/Supabase) en las tablas de estado personal (`estado_jugador`, `recursos_jugador`, `personajes`, `misiones`, `expediciones`, `libros`, `registros_lectura`, `edificios`, `progreso_campana`).
- Evaluar almacenamiento externo de portadas (`libros.portada`) en object storage en lugar de DataURL local para reducir el tamaño de sincronización.

---

## 2. Prompt listo para pegar en la IA de `dbdiagram.io`

Copiá y pegá el siguiente texto directamente en el generador IA de `dbdiagram.io`:

```text
Diseñá un diagrama entidad-relación en DBML para "App Focus RPG", una aplicación de productividad RPG local-first (originalmente en IndexedDB con Dexie.js v3, traducida a nombres relacionales en snake_case).

Creá exactamente estos 8 enums:
- prioridad_mision: 'normal', 'del_dia'
- dificultad_mision: 'baja', 'media', 'alta'
- estado_mision: 'pendiente', 'completada', 'pospuesta'
- estado_expedicion: 'activa', 'completada', 'interrumpida'
- rol_personaje: 'guia', 'aventurero', 'bibliotecaria'
- estado_libro: 'leyendo', 'completado'
- estado_visual_edificio: 'danada', 'parcial', 'recuperada'
- tipo_edificio: 'biblioteca'

Creá exactamente estas 10 tablas con PK, nulabilidad, defaults, índices y notas en español:

1. estado_jugador (Dexie: estadoJugador, v2/v3):
   - id varchar PK (ej. 'principal')
   - nombre_jugador varchar(40) nullable (Dexie: nombreJugador; nombre local del protagonista; OPEN-22, T-28)
   - ultima_bienvenida_fecha varchar(10) nullable (formato AAAA-MM-DD local; OPEN-07)
   - ultima_visita_biblioteca_fecha varchar(10) nullable (formato AAAA-MM-DD local; saludo diario de la bibliotecaria; DEC-10)
   - eventos_vistos_ids jsonb NOT NULL default '[]' (lista de IDs de novedades ya vistas; en nube futura conviene normalizar en tabla eventos_vistos)

2. recursos_jugador (Dexie: recursos):
   - id varchar PK (ej. 'principal')
   - monedas int NOT NULL default 0
   - materiales int NOT NULL default 0

3. personajes (Dexie: personajes):
   - id varchar PK ('guia', 'aventurera', 'bibliotecaria')
   - nombre varchar NOT NULL
   - rol rol_personaje NOT NULL
   - nivel int NOT NULL default 1
   - xp int NOT NULL default 0
   - puntos_vinculo int NOT NULL default 0
   - nivel_vinculo int NOT NULL default 0
   (Nota: sprite, descripcion y estadisticasBase de aventureros viven en src/content/personajes.json, no en la BD)

4. misiones (Dexie: misiones):
   - id int PK increment
   - fecha varchar(10) NOT NULL (AAAA-MM-DD local)
   - titulo varchar NOT NULL
   - prioridad prioridad_mision NOT NULL
   - dificultad dificultad_mision NOT NULL
   - estado estado_mision NOT NULL default 'pendiente'
   - creada_en bigint NOT NULL (Unix ms)
   - completada_en bigint nullable (Unix ms)
   Índices: fecha, estado

5. expediciones (Dexie: expediciones):
   - id int PK increment
   - actividad varchar NOT NULL
   - mision_id int nullable FK -> misiones.id (ON DELETE SET NULL)
   - duracion_planificada_ms bigint NOT NULL
   - iniciada_en bigint NOT NULL (Unix ms)
   - finalizada_en bigint nullable (Unix ms)
   - duracion_real_ms bigint NOT NULL default 0
   - estado estado_expedicion NOT NULL default 'activa'
   - xp_ganada int NOT NULL default 0
   - monedas_ganadas int NOT NULL default 0
   - materiales_ganados int nullable default 0
   - puntos_vinculo_ganados int nullable default 0
   Índices: estado, iniciada_en, mision_id

6. expedicion_personajes (tabla puente N:M que resuelve Expedicion.personajesIds):
   - expedicion_id int NOT NULL FK -> expediciones.id (ON DELETE CASCADE)
   - personaje_id varchar NOT NULL FK -> personajes.id
   PK compuesta: (expedicion_id, personaje_id)
   Índice: personaje_id

7. libros (Dexie: libros):
   - id int PK increment
   - titulo varchar NOT NULL
   - autor varchar nullable
   - portada text nullable (DataURL local, clave base o URL externa; OPEN-11)
   - paginas_totales int nullable (obligatorio >= 1 en altas nuevas; nullable en BD por compatibilidad v1/v2)
   - pagina_actual int NOT NULL default 0
   - capitulo_actual varchar nullable
   - estado estado_libro NOT NULL default 'leyendo'
   - iniciado_en bigint NOT NULL (Unix ms)
   - completado_en bigint nullable (Unix ms)
   - nota_final text nullable
   Índice: estado

8. registros_lectura (Dexie: registrosLectura):
   - id int PK increment
   - libro_id int NOT NULL FK -> libros.id (ON DELETE CASCADE)
   - fecha varchar(10) NOT NULL (AAAA-MM-DD local)
   - minutos int NOT NULL
   - paginas_leidas int NOT NULL
   - capitulo varchar nullable
   - reflexion text nullable (privada en local; RNF-06)
   - creado_en bigint nullable (Unix ms)
   Índices: libro_id, fecha

9. edificios (Dexie: edificios):
   - id varchar PK (ej. 'biblioteca')
   - tipo tipo_edificio NOT NULL default 'biblioteca'
   - minutos_totales int NOT NULL default 0
   - libros_completados int NOT NULL default 0
   - estado_visual estado_visual_edificio NOT NULL default 'danada'
   - xp int nullable default 0 (experiencia de restauración calculada desde lectura)
   Índice: tipo
   (Nota: nombre y fondos por estado viven en src/content/edificios.json)

10. progreso_campana (Dexie: progresoCampana, v3):
   - nivel_id varchar PK (referencia a src/content/campana.json)
   - superado boolean NOT NULL default false
   - primera_victoria_en bigint nullable (Unix ms)
   - intentos int NOT NULL default 0

Cardinalidades:
- misiones (1) --- (0..N) expediciones (expediciones.mision_id es opcional)
- expediciones (N) --- (M) personajes a través de expedicion_personajes
- libros (1) --- (0..N) registros_lectura (borrado en cascada)

Agregá una nota de proyecto indicando que existe exportación/importación en JSON versionado (Respaldo version 1 con estadoJugador y progresoCampana opcionales) y parametrización en src/content/*.json (balance.json, personajes.json, campana.json, edificios.json, dialogos.json).
```

---

## 3. Código DBML Canónico Completo

Bloque listo para copiar y pegar directamente en `https://dbdiagram.io/d`:

```dbml
Project app_focus_rpg {
  database_type: 'PostgreSQL'
  Note: '''
    Modelo relacional canónico de App Focus RPG (traducción 1:1 de BaseDatosFocus v3 en IndexedDB/Dexie.js).
    Los nombres de tablas y columnas usan snake_case; cada campo indica su equivalente camelCase en src/domain/tipos.ts.
    Persistencia MVP local-first con respaldo JSON versionado (Respaldo version: 1, estadoJugador y progresoCampana opcionales por retrocompatibilidad).
    Metadatos estáticos y reglas parametrizables viven en src/content/*.json (balance.json, personajes.json, campana.json, edificios.json, dialogos.json).
  '''
}

// =========================
// Enums del dominio
// =========================

Enum prioridad_mision {
  normal
  del_dia
}

Enum dificultad_mision {
  baja
  media
  alta
}

Enum estado_mision {
  pendiente
  completada
  pospuesta
}

Enum estado_expedicion {
  activa
  completada
  interrumpida
}

Enum rol_personaje {
  guia
  aventurero
  bibliotecaria
}

Enum estado_libro {
  leyendo
  completado
}

Enum estado_visual_edificio {
  danada
  parcial
  recuperada
}

Enum tipo_edificio {
  biblioteca
}

// =========================
// Tablas principales
// =========================

Table estado_jugador {
  id varchar [pk, note: 'Dexie: estadoJugador.id (registro singleton "principal", agregado en v2)']
  nombre_jugador varchar(40) [note: 'Dexie: nombreJugador (nullable; máximo 40 caracteres sin controles ni saltos; OPEN-22, T-28)']
  ultima_bienvenida_fecha varchar(10) [note: 'Dexie: ultimaBienvenidaFecha (AAAA-MM-DD local). Controla bienvenida diaria única (OPEN-07)']
  ultima_visita_biblioteca_fecha varchar(10) [note: 'Dexie: ultimaVisitaBibliotecaFecha (AAAA-MM-DD local). Controla saludo diario de la bibliotecaria (DEC-10)']
  eventos_vistos_ids jsonb [not null, default: '[]', note: 'Dexie: eventosVistosIds (string[]). En nube futura se recomienda normalizar en tabla eventos_vistos']

  Note: 'Store Dexie: estadoJugador (esquema v2/v3). Trazabilidad: OPEN-07, OPEN-22, RNF-02, T-28, DEC-10.'
}

Table recursos_jugador {
  id varchar [pk, note: 'Dexie: recursos.id (registro singleton "principal")']
  monedas int [not null, default: 0, note: 'Dexie: monedas. Valor inicial configurable en balance.json']
  materiales int [not null, default: 0, note: 'Dexie: materiales. Valor inicial configurable en balance.json']

  Note: 'Store Dexie: recursos (esquema v1). Trazabilidad: RF-02.3, RNF-01, OPEN-09.'
}

Table personajes {
  id varchar [pk, note: 'Dexie: personajes.id ("guia", "aventurera", "bibliotecaria")']
  nombre varchar [not null, note: 'Dexie: nombre']
  rol rol_personaje [not null, note: 'Dexie: rol']
  nivel int [not null, default: 1, note: 'Dexie: nivel']
  xp int [not null, default: 0, note: 'Dexie: xp (acumulada en el nivel actual)']
  puntos_vinculo int [not null, default: 0, note: 'Dexie: puntosVinculo']
  nivel_vinculo int [not null, default: 0, note: 'Dexie: nivelVinculo']

  Note: 'Store Dexie: personajes (esquema v1). Metadatos sprite, descripcion y estadisticasBase (solo rol aventurero) residen en src/content/personajes.json (DEC-05, DEC-11). Trazabilidad: RF-03, OPEN-09.'
}

Table misiones {
  id int [pk, increment, note: 'Dexie: misiones.id (++id)']
  fecha varchar(10) [not null, note: 'Dexie: fecha (AAAA-MM-DD en zona local)']
  titulo varchar [not null, note: 'Dexie: titulo']
  prioridad prioridad_mision [not null, note: 'Dexie: prioridad']
  dificultad dificultad_mision [not null, note: 'Dexie: dificultad']
  estado estado_mision [not null, default: 'pendiente', note: 'Dexie: estado']
  creada_en bigint [not null, note: 'Dexie: creadaEn (Unix ms)']
  completada_en bigint [note: 'Dexie: completadaEn (Unix ms, opcional)']

  Indexes {
    fecha [name: 'idx_misiones_fecha']
    estado [name: 'idx_misiones_estado']
  }

  Note: 'Store Dexie: misiones (esquema v1). Trazabilidad: RF-01, RN-02, RN-03, RNF-01.'
}

Table expediciones {
  id int [pk, increment, note: 'Dexie: expediciones.id (++id)']
  actividad varchar [not null, note: 'Dexie: actividad']
  mision_id int [note: 'Dexie: misionId (opcional; FK a misiones.id)']
  duracion_planificada_ms bigint [not null, note: 'Dexie: duracionPlanificadaMs']
  iniciada_en bigint [not null, note: 'Dexie: iniciadaEn (Unix ms; reloj real persistido para resiliencia en 2do plano)']
  finalizada_en bigint [note: 'Dexie: finalizadaEn (Unix ms, opcional)']
  duracion_real_ms bigint [not null, default: 0, note: 'Dexie: duracionRealMs']
  estado estado_expedicion [not null, default: 'activa', note: 'Dexie: estado']
  xp_ganada int [not null, default: 0, note: 'Dexie: xpGanada']
  monedas_ganadas int [not null, default: 0, note: 'Dexie: monedasGanadas']
  materiales_ganados int [default: 0, note: 'Dexie: materialesGanados (opcional en tipo TS; operaciones.ts siempre persiste número)']
  puntos_vinculo_ganados int [default: 0, note: 'Dexie: puntosVinculoGanados (opcional en tipo TS; operaciones.ts siempre persiste número)']

  Indexes {
    estado [name: 'idx_expediciones_estado']
    iniciada_en [name: 'idx_expediciones_iniciada_en']
    mision_id [name: 'idx_expediciones_mision_id']
  }

  Note: 'Store Dexie: expediciones (esquema v1). Participantes N:M se modelan en expedicion_personajes (en Dexie: personajesIds: string[]). Trazabilidad: RF-02, RN-04, RN-05, RNF-03, OPEN-03, OPEN-09, OPEN-10.'
}

Table expedicion_personajes {
  expedicion_id int [not null, note: 'FK a expediciones.id']
  personaje_id varchar [not null, note: 'FK a personajes.id']

  Indexes {
    (expedicion_id, personaje_id) [pk, name: 'pk_expedicion_personajes']
    personaje_id [name: 'idx_expedicion_personajes_personaje_id']
  }

  Note: 'Tabla puente relacional N:M equivalente a Expedicion.personajesIds en Dexie (máximo configurable en balance.json: maxAventurerosPorExpedicion = 3).'
}

Table libros {
  id int [pk, increment, note: 'Dexie: libros.id (++id)']
  titulo varchar [not null, note: 'Dexie: titulo']
  autor varchar [note: 'Dexie: autor (opcional)']
  portada text [note: 'Dexie: portada (DataURL local, clave base o URL externa; OPEN-11)']
  paginas_totales int [note: 'Dexie: paginasTotales (obligatorio >= 1 en crearLibro; opcional en tipo TS/Respaldo por compatibilidad v1/v2)']
  pagina_actual int [not null, default: 0, note: 'Dexie: paginaActual']
  capitulo_actual varchar [note: 'Dexie: capituloActual (opcional)']
  estado estado_libro [not null, default: 'leyendo', note: 'Dexie: estado']
  iniciado_en bigint [not null, note: 'Dexie: iniciadoEn (Unix ms)']
  completado_en bigint [note: 'Dexie: completadoEn (Unix ms, opcional)']
  nota_final text [note: 'Dexie: notaFinal (opcional)']

  Indexes {
    estado [name: 'idx_libros_estado']
  }

  Note: 'Store Dexie: libros (esquema v1). Trazabilidad: RF-04.2, RF-04.3, RN-06, OPEN-11, DEC-10.'
}

Table registros_lectura {
  id int [pk, increment, note: 'Dexie: registrosLectura.id (++id)']
  libro_id int [not null, note: 'Dexie: libroId (FK a libros.id)']
  fecha varchar(10) [not null, note: 'Dexie: fecha (AAAA-MM-DD local)']
  minutos int [not null, note: 'Dexie: minutos (>= 1)']
  paginas_leidas int [not null, note: 'Dexie: paginasLeidas (>= 0)']
  capitulo varchar [note: 'Dexie: capitulo (opcional)']
  reflexion text [note: 'Dexie: reflexion (privada en local; RNF-06)']
  creado_en bigint [note: 'Dexie: creadoEn (Unix ms; opcional en tipo TS, asignado al crear)']

  Indexes {
    libro_id [name: 'idx_registros_lectura_libro_id']
    fecha [name: 'idx_registros_lectura_fecha']
  }

  Note: 'Store Dexie: registrosLectura (esquema v1). Trazabilidad: RF-04.2, RF-05, RN-06, RNF-06.'
}

Table edificios {
  id varchar [pk, note: 'Dexie: edificios.id ("biblioteca")']
  tipo tipo_edificio [not null, default: 'biblioteca', note: 'Dexie: tipo']
  minutos_totales int [not null, default: 0, note: 'Dexie: minutosTotales (recalculado desde registros_lectura)']
  libros_completados int [not null, default: 0, note: 'Dexie: librosCompletados (recalculado desde libros)']
  estado_visual estado_visual_edificio [not null, default: 'danada', note: 'Dexie: estadoVisual (danada -> parcial -> recuperada según balance.json)']
  xp int [default: 0, note: 'Dexie: xp (opcional en tipo TS; calculada desde minutos, páginas leídas y libros completados)']

  Indexes {
    tipo [name: 'idx_edificios_tipo']
  }

  Note: 'Store Dexie: edificios (esquema v1, ampliado en v3). Nombre y rutas de fondos residen en src/content/edificios.json (DEC-05). Trazabilidad: RF-04.3, RN-06, OPEN-08, DEC-10.'
}

Table progreso_campana {
  nivel_id varchar [pk, note: 'Dexie: progresoCampana.nivelId (ID definido en src/content/campana.json)']
  superado boolean [not null, default: false, note: 'Dexie: superado (habilita el nivel siguiente y bloquea doble recompensa)']
  primera_victoria_en bigint [note: 'Dexie: primeraVictoriaEn (Unix ms, opcional)']
  intentos int [not null, default: 0, note: 'Dexie: intentos']

  Note: 'Store Dexie: progresoCampana (esquema v3). Garantiza desbloqueo secuencial y entrega única de recompensas sin XP en campaña (DEC-11, RF-07).'
}

// =========================
// Relaciones y cardinalidades
// =========================

Ref fk_expediciones_mision: expediciones.mision_id > misiones.id [delete: set null]
Ref fk_exp_pj_expedicion: expedicion_personajes.expedicion_id > expediciones.id [delete: cascade]
Ref fk_exp_pj_personaje: expedicion_personajes.personaje_id > personajes.id
Ref fk_registros_libro: registros_lectura.libro_id > libros.id [delete: cascade]
```
