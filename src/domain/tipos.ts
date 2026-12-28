/** Nivel de dificultad asignado a una misión. */
export type Dificultad = 'baja' | 'media' | 'alta';

/** Nivel de prioridad de una misión dentro del día. */
export type Prioridad = 'normal' | 'del_dia';

/** Estado del ciclo de vida de una misión. */
export type EstadoMision = 'pendiente' | 'completada' | 'pospuesta';

/** Objetivo o tarea diaria planificada por el usuario. */
export interface Mision {
  /** Identificador autoincremental asignado por IndexedDB. */
  id?: number;
  /** Fecha asignada en formato AAAA-MM-DD. */
  fecha: string;
  /** Título breve de la misión. */
  titulo: string;
  /** Prioridad dentro de la jornada. */
  prioridad: Prioridad;
  /** Dificultad estimada para calcular recompensas. */
  dificultad: Dificultad;
  /** Estado actual de la misión. */
  estado: EstadoMision;
  /** Marca de tiempo Unix (ms) de creación. */
  creadaEn: number;
  /** Marca de tiempo Unix (ms) de finalización, si aplica. */
  completadaEn?: number;
}

/** Estado del ciclo de vida de una expedición de enfoque. */
export type EstadoExpedicion = 'activa' | 'completada' | 'interrumpida';

/** Sesión de enfoque cronometrada con reloj real. */
export interface Expedicion {
  /** Identificador autoincremental asignado por IndexedDB. */
  id?: number;
  /** Nombre o descripción de la actividad realizada. */
  actividad: string;
  /** Identificador opcional de la misión vinculada. */
  misionId?: number;
  /** Identificadores de los personajes participantes. */
  personajesIds: string[];
  /** Duración planificada en milisegundos. */
  duracionPlanificadaMs: number;
  /** Marca de tiempo Unix (ms) de inicio. */
  iniciadaEn: number;
  /** Marca de tiempo Unix (ms) de cierre, si ya terminó. */
  finalizadaEn?: number;
  /** Duración real transcurrida en milisegundos. */
  duracionRealMs: number;
  /** Estado actual de la expedición. */
  estado: EstadoExpedicion;
  /** Experiencia acreditada al cerrar la expedición. */
  xpGanada: number;
  /** Monedas acreditadas al cerrar la expedición. */
  monedasGanadas: number;
  /** Materiales acreditados al cerrar la expedición. */
  materialesGanados?: number;
  /** Puntos de vínculo acreditados a cada personaje participante. */
  puntosVinculoGanados?: number;
}

/** Rol narrativo y funcional de un personaje dentro del pueblo. */
export type RolPersonaje = 'guia' | 'aventurero' | 'bibliotecaria';

/** Estadísticas de combate de un aventurero o enemigo de campaña. */
export interface EstadisticasCombate {
  /** Puntos de vida máximos o actuales. */
  hp: number;
  /** Ataque físico/mágico base. */
  atk: number;
  /** Defensa para mitigar daño recibido. */
  def: number;
  /** Velocidad que determina el orden de turno. */
  spd: number;
  /** Probabilidad de golpe crítico en porcentaje (0..100). */
  critPct: number;
}

/** Estado persistido de un personaje (progresión y vínculo). */
export interface Personaje {
  /** Identificador estable definido en el archivo de contenido. */
  id: string;
  /** Nombre visible del personaje. */
  nombre: string;
  /** Rol que cumple en el sistema. */
  rol: RolPersonaje;
  /** Nivel actual de progresión. */
  nivel: number;
  /** Experiencia acumulada en el nivel actual. */
  xp: number;
  /** Puntos de vínculo acumulados. */
  puntosVinculo: number;
  /** Nivel actual de vínculo con el jugador. */
  nivelVinculo: number;
}

/** Estado de lectura de un libro en la biblioteca. */
export type EstadoLibro = 'leyendo' | 'completado';

/** Libro registrado dentro de la biblioteca personal. */
export interface Libro {
  /** Identificador autoincremental asignado por IndexedDB. */
  id?: number;
  /** Título del libro. */
  titulo: string;
  /** Autor opcional del libro. */
  autor?: string;
  /** Cantidad total de páginas, si se conoce. */
  paginasTotales?: number;
  /** Última página alcanzada. */
  paginaActual: number;
  /** Capítulo actual opcional. */
  capituloActual?: string;
  /** Portada del libro (DataURL local, clave base o URL externa). */
  portada?: string;
  /** Estado actual del libro. */
  estado: EstadoLibro;
  /** Marca de tiempo Unix (ms) en que se inició la lectura. */
  iniciadoEn: number;
  /** Marca de tiempo Unix (ms) de finalización, si aplica. */
  completadoEn?: number;
  /** Nota o balance personal al completar el libro. */
  notaFinal?: string;
}

/** Registro individual de una sesión de lectura. */
export interface RegistroLectura {
  /** Identificador autoincremental asignado por IndexedDB. */
  id?: number;
  /** Identificador del libro asociado. */
  libroId: number;
  /** Fecha del registro en formato AAAA-MM-DD. */
  fecha: string;
  /** Minutos dedicados en esta sesión. */
  minutos: number;
  /** Páginas leídas en esta sesión. */
  paginasLeidas: number;
  /** Capítulo leído o alcanzado, opcional. */
  capitulo?: string;
  /** Reflexión privada guardada localmente, opcional. */
  reflexion?: string;
  /** Marca de tiempo Unix (ms) de creación del registro. */
  creadoEn?: number;
}

/** Estado visual de restauración de un edificio del pueblo. */
export type EstadoVisualEdificio = 'danada' | 'parcial' | 'recuperada';

/** Estado persistido de un edificio restaurable del pueblo. */
export interface Edificio {
  /** Identificador estable definido en el archivo de contenido. */
  id: string;
  /** Tipo de edificio del pueblo. */
  tipo: 'biblioteca';
  /** Minutos totales acumulados asociados al edificio. */
  minutosTotales: number;
  /** Cantidad de libros completados aportados a la restauración. */
  librosCompletados: number;
  /** Estado visual actual derivado del progreso. */
  estadoVisual: EstadoVisualEdificio;
  /** Experiencia acumulada de restauración del edificio (opcional por compatibilidad con v1/v2). */
  xp?: number;
}

/** Contenedor de recursos generales del jugador. */
export interface Recursos {
  /** Identificador del registro de recursos (p. ej. 'principal'). */
  id: string;
  /** Monedas acumuladas. */
  monedas: number;
  /** Materiales acumulados. */
  materiales: number;
}

/** Estado persistido de avance e intentos para un nivel de campaña. */
export interface ProgresoCampana {
  /** Identificador del nivel de campaña definido en `campana.json`. */
  nivelId: string;
  /** Indica si el nivel ya fue superado al menos una vez. */
  superado: boolean;
  /** Marca de tiempo Unix (ms) de la primera victoria, si aplica. */
  primeraVictoriaEn?: number;
  /** Cantidad total de combates iniciados/registrados en este nivel. */
  intentos: number;
}

/** Estado diario, perfil local y de avisos ya mostrados al jugador (OPEN-07, OPEN-22). */
export interface EstadoJugador {
  /** Identificador del registro (p. ej. 'principal'). */
  id: string;
  /** Nombre personalizado del protagonista elegido localmente (OPEN-22, T-28). */
  nombreJugador?: string;
  /** Fecha local AAAA-MM-DD en que se mostró la bienvenida diaria. */
  ultimaBienvenidaFecha?: string;
  /** Fecha local AAAA-MM-DD de la última visita diaria a la Biblioteca (DEC-10). */
  ultimaVisitaBibliotecaFecha?: string;
  /** Identificadores de eventos/notificaciones ya vistos para no repetirlos. */
  eventosVistosIds: string[];
}

/** Formato versionado para exportar e importar respaldos JSON completos. */
export interface Respaldo {
  /** Versión del esquema de respaldo. */
  version: 1;
  /** Fecha y hora de exportación en formato ISO 8601. */
  exportadoEn: string;
  /** Colección completa de registros por tabla. */
  datos: {
    misiones: Mision[];
    expediciones: Expedicion[];
    personajes: Personaje[];
    libros: Libro[];
    registrosLectura: RegistroLectura[];
    edificios: Edificio[];
    recursos: Recursos[];
    estadoJugador?: EstadoJugador[];
    progresoCampana?: ProgresoCampana[];
  };
}
