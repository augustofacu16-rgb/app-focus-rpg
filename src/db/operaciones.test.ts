import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDatosFocus, inicializarBaseDatos } from './baseDatos';
import {
  completarLibro,
  completarMisionSinTemporizador,
  crearLibro,
  crearMision,
  crearMisionesEnLote,
  editarLibro,
  editarMision,
  editarSesionLectura,
  eliminarLibro,
  eliminarMision,
  eliminarSesionLectura,
  finalizarExpedicion,
  guardarNombreJugador,
  iniciarExpedicion,
  marcarEventosVistos,
  posponerMisionParaManana,
  reactivarMisionHoy,
  registrarBienvenidaDiaria,
  registrarResultadoCombateCampana,
  registrarSesionLectura,
  registrarVisitaBibliotecaDiaria,
  reiniciarDatosLocales,
} from './operaciones';

let contador = 0;
const basesAbiertas: BaseDatosFocus[] = [];

function crearBasePrueba(): BaseDatosFocus {
  contador += 1;
  const base = new BaseDatosFocus(
    `focus-rpg-test-operaciones-${Date.now()}-${contador}`,
  );
  basesAbiertas.push(base);
  return base;
}

afterEach(async () => {
  while (basesAbiertas.length > 0) {
    const base = basesAbiertas.pop();
    if (base) {
      await base.delete();
    }
  }
});

describe('operaciones de misiones', () => {
  it('permite crear, editar, posponer, reactivar y eliminar sin penalización', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const id = await crearMision(
      {
        titulo: 'Ordenar escritorio',
        prioridad: 'normal',
        dificultad: 'baja',
        fecha: '2026-12-23',
      },
      base,
    );

    await editarMision(
      id,
      { titulo: 'Ordenar escritorio completo', prioridad: 'del_dia' },
      base,
    );
    await posponerMisionParaManana(id, '2026-12-23', base);

    let mision = await base.misiones.get(id);
    expect(mision?.estado).toBe('pospuesta');
    expect(mision?.fecha).toBe('2026-12-24');

    await reactivarMisionHoy(id, '2026-12-24', base);
    mision = await base.misiones.get(id);
    expect(mision?.estado).toBe('pendiente');
    expect(mision?.fecha).toBe('2026-12-24');

    await eliminarMision(id, base);
    expect(await base.misiones.get(id)).toBeUndefined();
  });

  it('mantiene editables y eliminables las misiones pospuestas, y bloquea ambos en completadas (T-30)', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const pospuestaId = await crearMision(
      {
        titulo: 'Misión pospuesta',
        prioridad: 'normal',
        dificultad: 'media',
        fecha: '2026-12-23',
      },
      base,
    );
    await posponerMisionParaManana(pospuestaId, '2026-12-23', base);
    await editarMision(
      pospuestaId,
      { titulo: 'Misión pospuesta editada', dificultad: 'alta' },
      base,
    );
    const pospuesta = await base.misiones.get(pospuestaId);
    expect(pospuesta?.titulo).toBe('Misión pospuesta editada');
    expect(pospuesta?.estado).toBe('pospuesta');

    await eliminarMision(pospuestaId, base);
    expect(await base.misiones.get(pospuestaId)).toBeUndefined();

    // Eliminar un id inexistente no debe lanzar error.
    await expect(eliminarMision(999_999, base)).resolves.toBeUndefined();

    const completadaId = await crearMision(
      {
        titulo: 'Misión cerrada',
        prioridad: 'del_dia',
        dificultad: 'alta',
        fecha: '2026-12-23',
      },
      base,
    );
    await completarMisionSinTemporizador(completadaId, base);

    await expect(
      editarMision(completadaId, { titulo: 'Intento de cambio' }, base),
    ).rejects.toThrow(
      'No se puede editar una misión completada porque sus recompensas ya fueron acreditadas.',
    );

    await expect(eliminarMision(completadaId, base)).rejects.toThrow(
      'No se puede eliminar una misión completada para preservar la coherencia con las recompensas acreditadas.',
    );

    const intacta = await base.misiones.get(completadaId);
    expect(intacta?.titulo).toBe('Misión cerrada');
    expect(intacta?.estado).toBe('completada');
  });

  it('completa una misión de forma idempotente acreditando monedas, vínculo y XP', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const id = await crearMision(
      {
        titulo: 'Estudiar capítulo 1',
        prioridad: 'del_dia',
        dificultad: 'alta',
        fecha: '2026-12-23',
      },
      base,
    );

    const primero = await completarMisionSinTemporizador(id, base);
    expect(primero.yaCompletada).toBe(false);
    expect(primero.xpGanada).toBe(53);
    expect(primero.monedasGanadas).toBe(30);
    expect(primero.puntosVinculoGuia).toBe(11);

    const segundo = await completarMisionSinTemporizador(id, base);
    expect(segundo.yaCompletada).toBe(true);
    expect(segundo.xpGanada).toBe(0);

    const recursos = await base.recursos.get('principal');
    expect(recursos?.monedas).toBe(30);

    const guia = await base.personajes.get('guia');
    expect(guia?.puntosVinculo).toBe(11);
    expect(guia?.xp).toBe(0);

    const aventurera = await base.personajes.get('aventurera');
    expect(aventurera?.xp).toBe(53);
    expect(aventurera?.nivel).toBe(1);
  });

  it('crea misiones en lote de forma atómica y rechaza listas vacías o con algún ítem inválido (T-07)', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await expect(crearMisionesEnLote([], base)).rejects.toThrow(
      /al menos una misión/i,
    );

    await expect(
      crearMisionesEnLote(
        [
          {
            titulo: 'Misión válida 1',
            prioridad: 'normal',
            dificultad: 'baja',
            fecha: '2026-12-23',
          },
          {
            titulo: '   ',
            prioridad: 'del_dia',
            dificultad: 'alta',
            fecha: '2026-12-23',
          },
        ],
        base,
      ),
    ).rejects.toThrow(/título de la misión/i);

    expect(await base.misiones.count()).toBe(0);

    const ids = await crearMisionesEnLote(
      [
        {
          titulo: '  Repasar apuntes  ',
          prioridad: 'del_dia',
          dificultad: 'media',
          fecha: '2026-12-23',
        },
        {
          titulo: 'Ordenar escritorio',
          prioridad: 'normal',
          dificultad: 'baja',
        },
      ],
      base,
    );

    expect(ids).toHaveLength(2);
    const guardadas = await base.misiones.toArray();
    expect(guardadas).toHaveLength(2);
    expect(guardadas[0].titulo).toBe('Repasar apuntes');
    expect(guardadas[0].estado).toBe('pendiente');
    expect(guardadas[1].titulo).toBe('Ordenar escritorio');
    expect(guardadas[1].fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('desasocia misionId en expediciones al eliminar una misión vinculada (T-09.1)', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const misionId = await crearMision(
      {
        titulo: 'Misión vinculada',
        prioridad: 'del_dia',
        dificultad: 'media',
        fecha: '2026-12-23',
      },
      base,
    );
    const otraMisionId = await crearMision(
      {
        titulo: 'Otra misión',
        prioridad: 'normal',
        dificultad: 'baja',
        fecha: '2026-12-23',
      },
      base,
    );

    const expVinculadaId = await iniciarExpedicion(
      {
        actividad: 'Enfoque con misión',
        misionId,
        personajesIds: ['aventurera'],
        duracionPlanificadaMin: 25,
        ahoraMs: 1_700_000_000_000,
      },
      base,
    );
    await finalizarExpedicion(
      expVinculadaId,
      {
        interrumpida: false,
        ahoraMs: 1_700_001_500_000,
        fechaHoyISO: '2026-12-23',
      },
      base,
    );

    const expOtraId = await iniciarExpedicion(
      {
        actividad: 'Enfoque con otra misión',
        misionId: otraMisionId,
        personajesIds: ['aventurera'],
        duracionPlanificadaMin: 15,
        ahoraMs: 1_700_002_000_000,
      },
      base,
    );

    await eliminarMision(misionId, base);

    expect(await base.misiones.get(misionId)).toBeUndefined();
    const expDesasociada = await base.expediciones.get(expVinculadaId);
    expect(expDesasociada).toBeDefined();
    expect(expDesasociada?.misionId).toBeUndefined();

    const expOtra = await base.expediciones.get(expOtraId);
    expect(expOtra?.misionId).toBe(otraMisionId);
  });

  it('reinicia los datos locales y restaura el estado inicial idempotente (T-09.3)', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const misionId = await crearMision(
      {
        titulo: 'Misión temporal',
        prioridad: 'del_dia',
        dificultad: 'alta',
        fecha: '2026-12-23',
      },
      base,
    );
    await completarMisionSinTemporizador(misionId, base);
    const libroId = await crearLibro(
      { titulo: 'Libro temporal', paginasTotales: 120 },
      base,
    );
    await registrarSesionLectura(
      { libroId, minutos: 30, paginasLeidas: 20, fecha: '2026-12-23' },
      base,
    );
    await guardarNombreJugador('Camila', base);
    await registrarBienvenidaDiaria('2026-12-23', base);
    await registrarVisitaBibliotecaDiaria('2026-12-23', base);
    await marcarEventosVistos(['ev-1'], base);
    await registrarResultadoCombateCampana(
      { nivelId: 'nivel-1', personajesIds: ['aventurera'], victoria: true },
      base,
    );

    await reiniciarDatosLocales(base);

    expect(await base.misiones.count()).toBe(0);
    expect(await base.expediciones.count()).toBe(0);
    expect(await base.libros.count()).toBe(0);
    expect(await base.registrosLectura.count()).toBe(0);
    expect(await base.progresoCampana.count()).toBe(0);

    const personajes = await base.personajes.toArray();
    expect(personajes).toHaveLength(3);
    for (const pj of personajes) {
      expect(pj.nivel).toBe(1);
      expect(pj.xp).toBe(0);
      expect(pj.puntosVinculo).toBe(0);
      expect(pj.nivelVinculo).toBe(0);
    }

    const biblioteca = await base.edificios.get('biblioteca');
    expect(biblioteca?.minutosTotales).toBe(0);
    expect(biblioteca?.librosCompletados).toBe(0);
    expect(biblioteca?.estadoVisual).toBe('danada');

    const recursos = await base.recursos.get('principal');
    expect(recursos).toEqual({ id: 'principal', monedas: 0, materiales: 0 });

    const estado = await base.estadoJugador.get('principal');
    expect(estado).toEqual({ id: 'principal', eventosVistosIds: [] });
  });
});

describe('operaciones de expediciones', () => {
  it('impide iniciar más de una expedición activa y valida participantes', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await expect(
      iniciarExpedicion(
        {
          actividad: 'Sin equipo',
          personajesIds: [],
          duracionPlanificadaMin: 25,
        },
        base,
      ),
    ).rejects.toThrow(/entre 1 y 3/i);

    await iniciarExpedicion(
      {
        actividad: 'Bloque profundo',
        personajesIds: ['aventurera'],
        duracionPlanificadaMin: 25,
        ahoraMs: 1_700_000_000_000,
      },
      base,
    );

    await expect(
      iniciarExpedicion(
        {
          actividad: 'Otra simultánea',
          personajesIds: ['guia'],
          duracionPlanificadaMin: 15,
        },
        base,
      ),
    ).rejects.toThrow(/Ya hay una expedición activa/i);
  });

  it('finaliza una expedición idempotentemente y acredita XP, vínculo, monedas y materiales', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const inicio = new Date(2026, 11, 23, 10, 0, 0).getTime();
    const id = await iniciarExpedicion(
      {
        actividad: 'Preparar presentación',
        personajesIds: ['aventurera', 'bibliotecaria'],
        duracionPlanificadaMin: 60,
        ahoraMs: inicio,
      },
      base,
    );

    const res = await finalizarExpedicion(
      id,
      {
        interrumpida: false,
        ahoraMs: inicio + 60 * 60_000,
        fechaHoyISO: '2026-12-23',
      },
      base,
    );

    expect(res.yaFinalizada).toBe(false);
    expect(res.estado).toBe('completada');
    expect(res.xpGanada).toBe(120);
    expect(res.monedasGanadas).toBe(60);
    expect(res.materialesGanados).toBe(4);
    expect(res.puntosVinculoGanados).toBe(12);
    expect(res.subidasNivel).toHaveLength(2);

    const repetido = await finalizarExpedicion(
      id,
      {
        interrumpida: false,
        ahoraMs: inicio + 90 * 60_000,
        fechaHoyISO: '2026-12-23',
      },
      base,
    );
    expect(repetido.yaFinalizada).toBe(true);

    const aventurera = await base.personajes.get('aventurera');
    expect(aventurera?.nivel).toBe(2);
    expect(aventurera?.xp).toBe(20);
    expect(aventurera?.puntosVinculo).toBe(12);

    const recursos = await base.recursos.get('principal');
    expect(recursos).toEqual({ id: 'principal', monedas: 60, materiales: 4 });
  });

  it('aplica tope diario y rendimiento decreciente tras 240 minutos previos', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const inicio1 = new Date(2026, 11, 23, 8, 0, 0).getTime();
    const id1 = await iniciarExpedicion(
      {
        actividad: 'Sesión larga',
        personajesIds: ['aventurera'],
        duracionPlanificadaMin: 240,
        ahoraMs: inicio1,
      },
      base,
    );
    await finalizarExpedicion(
      id1,
      {
        interrumpida: false,
        ahoraMs: inicio1 + 240 * 60_000,
        fechaHoyISO: '2026-12-23',
      },
      base,
    );

    const inicio2 = new Date(2026, 11, 23, 14, 0, 0).getTime();
    const id2 = await iniciarExpedicion(
      {
        actividad: 'Sesión extra',
        personajesIds: ['aventurera'],
        duracionPlanificadaMin: 30,
        ahoraMs: inicio2,
      },
      base,
    );
    const res2 = await finalizarExpedicion(
      id2,
      {
        interrumpida: false,
        ahoraMs: inicio2 + 30 * 60_000,
        fechaHoyISO: '2026-12-23',
      },
      base,
    );

    expect(res2.aplicoTopeDiario).toBe(true);
    // 30 min al 50% = 15 min ponderados, con racha de 1% (1 día activo)
    expect(res2.xpGanada).toBe(Math.round(15 * 2 * 1.01));
  });
});

describe('operaciones de biblioteca y estado diario', () => {
  it('gestiona libros, sesiones de lectura, edición, eliminación y restauración', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const libroId = await crearLibro(
      {
        titulo: 'Clean Code',
        autor: 'Robert Martin',
        paginasTotales: 100,
        portada: 'base-azul',
      },
      base,
    );

    await editarLibro(libroId, { paginasTotales: 120 }, base);

    const s1 = await registrarSesionLectura(
      {
        libroId,
        minutos: 60,
        paginasLeidas: 40,
        capitulo: 'Cap. 1',
        fecha: '2026-12-23',
      },
      base,
    );
    expect(s1.estadoBiblioteca).toBe('danada');
    expect(s1.puntosVinculoGanados).toBe(12);

    await editarSesionLectura(
      s1.registroId,
      { minutos: 90, paginasLeidas: 50 },
      base,
    );
    let libro = await base.libros.get(libroId);
    expect(libro?.paginaActual).toBe(50);

    let biblio = await base.edificios.get('biblioteca');
    expect(biblio?.minutosTotales).toBe(90);
    // 90 min * 2 + 50 páginas * 1 = 230 XP
    expect(biblio?.xp).toBe(230);

    const completado = await completarLibro(libroId, 'Excelente lectura.', base);
    expect(completado.yaCompletado).toBe(false);
    expect(completado.estadoBiblioteca).toBe('parcial');
    expect(completado.cambioEstado).toBe(true);
    expect(completado.bonificacionVinculo).toBe(25);
    biblio = await base.edificios.get('biblioteca');
    // 230 + 150 por libro completado = 380 XP
    expect(biblio?.xp).toBe(380);

    const recompletado = await completarLibro(libroId, 'Otra nota', base);
    expect(recompletado.yaCompletado).toBe(true);

    const bibliotecaria = await base.personajes.get('bibliotecaria');
    expect(bibliotecaria?.puntosVinculo).toBe(37);

    await eliminarSesionLectura(s1.registroId, base);
    biblio = await base.edificios.get('biblioteca');
    expect(biblio?.minutosTotales).toBe(0);

    await eliminarLibro(libroId, base);
    libro = await base.libros.get(libroId);
    expect(libro).toBeUndefined();
    biblio = await base.edificios.get('biblioteca');
    expect(biblio?.estadoVisual).toBe('danada');
    expect(biblio?.librosCompletados).toBe(0);
  });

  it('persiste bienvenida diaria y deduplica eventos vistos (OPEN-07)', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await registrarBienvenidaDiaria('2026-12-23', base);
    await registrarVisitaBibliotecaDiaria('2026-12-24', base);
    await marcarEventosVistos(['ev-1', 'ev-2'], base);
    await marcarEventosVistos(['ev-2', 'ev-3'], base);

    const estado = await base.estadoJugador.get('principal');
    expect(estado).toEqual({
      id: 'principal',
      ultimaBienvenidaFecha: '2026-12-23',
      ultimaVisitaBibliotecaFecha: '2026-12-24',
      eventosVistosIds: ['ev-1', 'ev-2', 'ev-3'],
    });
  });

  it('exige paginasTotales entero >= 1 al crear un libro (DEC-10)', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await expect(
      crearLibro(
        {
          titulo: 'Sin páginas',
          paginasTotales: undefined as unknown as number,
        },
        base,
      ),
    ).rejects.toThrow(/páginas totales/i);

    await expect(
      crearLibro({ titulo: 'Cero páginas', paginasTotales: 0 }, base),
    ).rejects.toThrow(/al menos 1/i);
  });

  it('guarda y actualiza el nombre del protagonista preservando estado previo y validando formato (T-28)', async () => {
    const base = crearBasePrueba();

    // Alta cuando todavía no existe registro principal en estadoJugador.
    const guardadoInicial = await guardarNombreJugador('  Lucía  ', base);
    expect(guardadoInicial).toBe('Lucía');
    expect(await base.estadoJugador.get('principal')).toEqual({
      id: 'principal',
      nombreJugador: 'Lucía',
      eventosVistosIds: [],
    });

    await registrarBienvenidaDiaria('2026-12-24', base);
    await marcarEventosVistos(['cinematica-intro-demo'], base);

    // Edición posterior conserva ultimaBienvenidaFecha y eventosVistosIds.
    const actualizado = await guardarNombreJugador('  Mateo Sol  ', base);
    expect(actualizado).toBe('Mateo Sol');
    expect(await base.estadoJugador.get('principal')).toEqual({
      id: 'principal',
      nombreJugador: 'Mateo Sol',
      ultimaBienvenidaFecha: '2026-12-24',
      eventosVistosIds: ['cinematica-intro-demo'],
    });

    await expect(guardarNombreJugador('   ', base)).rejects.toThrow(
      'Ingresá tu nombre para continuar.',
    );
    await expect(guardarNombreJugador('a'.repeat(41), base)).rejects.toThrow(
      /40 caracteres/i,
    );
    await expect(guardarNombreJugador('Ana\nBelén', base)).rejects.toThrow(
      /caracteres de control/i,
    );

    const trasRechazos = await base.estadoJugador.get('principal');
    expect(trasRechazos?.nombreJugador).toBe('Mateo Sol');
  });
});

describe('validación y blindaje de operaciones', () => {
  it('rechaza fechas ISO inválidas en misiones, lecturas y bienvenida diaria', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await expect(
      crearMision(
        {
          titulo: 'Misión válida',
          prioridad: 'normal',
          dificultad: 'baja',
          fecha: '2026-02-29',
        },
        base,
      ),
    ).rejects.toThrow(/AAAA-MM-DD/i);

    const misionId = await crearMision(
      {
        titulo: 'Misión válida',
        prioridad: 'normal',
        dificultad: 'baja',
        fecha: '2026-12-23',
      },
      base,
    );

    await expect(
      editarMision(misionId, { fecha: '23/12/2026' }, base),
    ).rejects.toThrow(/AAAA-MM-DD/i);

    await expect(
      reactivarMisionHoy(misionId, 'fecha-invalida', base),
    ).rejects.toThrow(/AAAA-MM-DD/i);

    const libroId = await crearLibro(
      { titulo: 'Libro prueba', paginasTotales: 100 },
      base,
    );

    await expect(
      registrarSesionLectura(
        { libroId, minutos: 10, paginasLeidas: 5, fecha: '2026-13-01' },
        base,
      ),
    ).rejects.toThrow(/AAAA-MM-DD/i);

    const sesion = await registrarSesionLectura(
      { libroId, minutos: 10, paginasLeidas: 5, fecha: '2026-12-23' },
      base,
    );

    await expect(
      editarSesionLectura(sesion.registroId, { fecha: '2026-04-31' }, base),
    ).rejects.toThrow(/AAAA-MM-DD/i);

    await expect(
      registrarBienvenidaDiaria('2026-02-30', base),
    ).rejects.toThrow(/AAAA-MM-DD/i);
  });

  it('rechaza textos que superan LIMITES_TEXTO o contienen caracteres de control', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await expect(
      crearMision(
        {
          titulo: 'a'.repeat(121),
          prioridad: 'normal',
          dificultad: 'baja',
        },
        base,
      ),
    ).rejects.toThrow(/120 caracteres/i);

    await expect(
      crearMision(
        {
          titulo: 'Título\x00malo',
          prioridad: 'normal',
          dificultad: 'baja',
        },
        base,
      ),
    ).rejects.toThrow(/caracteres de control/i);

    await expect(
      iniciarExpedicion(
        {
          actividad: 'b'.repeat(121),
          personajesIds: ['aventurera'],
          duracionPlanificadaMin: 25,
        },
        base,
      ),
    ).rejects.toThrow(/120 caracteres/i);

    await expect(
      crearLibro(
        { titulo: 'Libro', autor: 'c'.repeat(81), paginasTotales: 100 },
        base,
      ),
    ).rejects.toThrow(/80 caracteres/i);

    const libroId = await crearLibro(
      { titulo: 'Libro válido', paginasTotales: 100 },
      base,
    );

    await expect(
      registrarSesionLectura(
        {
          libroId,
          minutos: 15,
          paginasLeidas: 5,
          reflexion: 'r'.repeat(601),
        },
        base,
      ),
    ).rejects.toThrow(/600 caracteres/i);

    await expect(
      completarLibro(libroId, 'n'.repeat(501), base),
    ).rejects.toThrow(/500 caracteres/i);
  });

  it('rechaza negativos, no finitos, decimales y paginaActual > paginasTotales sin clamp silencioso', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await expect(
      iniciarExpedicion(
        {
          actividad: 'Expedición',
          personajesIds: ['aventurera'],
          duracionPlanificadaMin: -10,
        },
        base,
      ),
    ).rejects.toThrow(/negativos/i);

    await expect(
      iniciarExpedicion(
        {
          actividad: 'Expedición',
          personajesIds: ['aventurera'],
          duracionPlanificadaMin: 721,
        },
        base,
      ),
    ).rejects.toThrow(/720/);

    await expect(
      iniciarExpedicion(
        {
          actividad: 'Expedición',
          personajesIds: ['aventurera'],
          duracionPlanificadaMin: 25.5,
        },
        base,
      ),
    ).rejects.toThrow(/entero/i);

    await expect(
      crearLibro({ titulo: 'Libro', paginasTotales: -50 }, base),
    ).rejects.toThrow(/negativos/i);

    const libroId = await crearLibro(
      { titulo: 'Libro', paginasTotales: 100 },
      base,
    );

    await expect(
      editarLibro(libroId, { paginaActual: -1 }, base),
    ).rejects.toThrow(/negativos/i);

    await expect(
      editarLibro(libroId, { paginaActual: 101 }, base),
    ).rejects.toThrow(/no puede superar el total de páginas/i);

    await expect(
      registrarSesionLectura(
        { libroId, minutos: -5, paginasLeidas: 10 },
        base,
      ),
    ).rejects.toThrow(/negativos/i);

    await expect(
      registrarSesionLectura(
        { libroId, minutos: 10, paginasLeidas: -2 },
        base,
      ),
    ).rejects.toThrow(/negativos/i);

    const sesion = await registrarSesionLectura(
      { libroId, minutos: 10, paginasLeidas: 5 },
      base,
    );

    await expect(
      editarSesionLectura(sesion.registroId, { minutos: Number.NaN }, base),
    ).rejects.toThrow(/número válido/i);

    await expect(
      editarSesionLectura(sesion.registroId, { paginasLeidas: -3 }, base),
    ).rejects.toThrow(/negativos/i);
  });
});

describe('operaciones de campaña y combate', () => {
  it('valida nivel, equipo único y rol aventurero; acredita recompensas solo en primera victoria y sin XP', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await expect(
      registrarResultadoCombateCampana(
        {
          nivelId: 'nivel-inexistente',
          personajesIds: ['aventurera'],
          victoria: true,
        },
        base,
      ),
    ).rejects.toThrow(/no se encontró el nivel/i);

    await expect(
      registrarResultadoCombateCampana(
        {
          nivelId: 'nivel-1',
          personajesIds: [],
          victoria: true,
        },
        base,
      ),
    ).rejects.toThrow(/entre 1 y 5/i);

    await expect(
      registrarResultadoCombateCampana(
        {
          nivelId: 'nivel-1',
          personajesIds: ['aventurera', 'aventurera'],
          victoria: true,
        },
        base,
      ),
    ).rejects.toThrow(/repetir personajes/i);

    await expect(
      registrarResultadoCombateCampana(
        {
          nivelId: 'nivel-1',
          personajesIds: ['guia'],
          victoria: true,
        },
        base,
      ),
    ).rejects.toThrow(/aventureros pueden combatir/i);

    // Derrota inicial: suma intento, no marca superado ni entrega recompensas
    const derrota = await registrarResultadoCombateCampana(
      {
        nivelId: 'nivel-1',
        personajesIds: ['aventurera'],
        victoria: false,
      },
      base,
    );
    expect(derrota).toEqual({
      primeraVictoria: false,
      yaSuperado: false,
      monedasGanadas: 0,
      materialesGanados: 0,
      puntosVinculoGanados: 0,
      intentos: 1,
      subidasVinculo: [],
    });

    // Primera victoria: acredita monedas, materiales y vínculo, pero NO XP
    const primeraVictoria = await registrarResultadoCombateCampana(
      {
        nivelId: 'nivel-1',
        personajesIds: ['aventurera'],
        victoria: true,
      },
      base,
    );
    expect(primeraVictoria).toEqual({
      primeraVictoria: true,
      yaSuperado: false,
      monedasGanadas: 30,
      materialesGanados: 8,
      puntosVinculoGanados: 10,
      intentos: 2,
      subidasVinculo: [],
    });

    const recursos = await base.recursos.get('principal');
    expect(recursos).toEqual({ id: 'principal', monedas: 30, materiales: 8 });

    const aventurera = await base.personajes.get('aventurera');
    expect(aventurera?.xp).toBe(0);
    expect(aventurera?.nivel).toBe(1);
    expect(aventurera?.puntosVinculo).toBe(10);

    // Repetición tras superar: incrementa intentos pero acredita 0 recompensas
    const repeticion = await registrarResultadoCombateCampana(
      {
        nivelId: 'nivel-1',
        personajesIds: ['aventurera'],
        victoria: true,
      },
      base,
    );
    expect(repeticion).toEqual({
      primeraVictoria: false,
      yaSuperado: true,
      monedasGanadas: 0,
      materialesGanados: 0,
      puntosVinculoGanados: 0,
      intentos: 3,
      subidasVinculo: [],
    });

    const progreso = await base.progresoCampana.get('nivel-1');
    expect(progreso?.superado).toBe(true);
    expect(progreso?.intentos).toBe(3);
    expect(progreso?.primeraVictoriaEn).toBeTypeOf('number');
  });
});
