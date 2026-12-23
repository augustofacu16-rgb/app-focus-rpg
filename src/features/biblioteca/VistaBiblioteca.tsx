import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, Lock, Plus, Search } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import balance from '../../content/balance.json';
import dialogosContenido from '../../content/dialogos.json';
import personajesContenido from '../../content/personajes.json';
import { db } from '../../db/baseDatos';
import {
  completarLibro,
  crearLibro,
  editarLibro,
  editarSesionLectura,
  eliminarLibro,
  eliminarSesionLectura,
  registrarSesionLectura,
} from '../../db/operaciones';
import { calcularEstadoBiblioteca } from '../../domain/biblioteca';
import { formatearFechaDDMMAAAA } from '../../domain/fechas';
import { obtenerProgresoVinculo } from '../../domain/progresion';
import type { Libro, RegistroLectura } from '../../domain/tipos';
import { BarraProgreso } from '../../ui/componentes/BarraProgreso';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { IndicadorRecurso } from '../../ui/componentes/IndicadorRecurso';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import {
  type NuevoAviso,
  useAvisos,
} from '../../ui/componentes/sistemaAvisos';
import { CajaDialogo } from '../../ui/contenedores/CajaDialogo';
import { ContenedorEscena } from '../../ui/contenedores/ContenedorEscena';
import {
  type DatosFormularioLibro,
  type DatosFormularioSesion,
  DialogoConfirmarEliminacion,
  DialogoCompletarLibro,
  DialogoFormularioLibro,
  DialogoSesionLectura,
} from './DialogosBiblioteca';
import { TarjetaLibro } from './TarjetaLibro';
import { obtenerInfoEstadoBiblioteca } from './portadas';

type FiltroBiblioteca = 'leyendo' | 'completado' | 'todos';

/** Vista funcional de la biblioteca, restauración del edificio y sesiones de lectura. */
export function VistaBiblioteca() {
  const idBusqueda = useId();
  const idFiltroGrupo = useId();

  const datos = useLiveQuery(async () => {
    const [edificio, libros, registros, bibliotecaria] = await Promise.all([
      db.edificios.get('biblioteca'),
      db.libros.toArray(),
      db.registrosLectura.toArray(),
      db.personajes.get('bibliotecaria'),
    ]);
    return { edificio, libros, registros, bibliotecaria };
  });

  const { mostrarAviso } = useAvisos();
  const [filtroEstado, setFiltroEstado] = useState<FiltroBiblioteca>('leyendo');
  const [busqueda, setBusqueda] = useState('');

  const [modalLibroAbierto, setModalLibroAbierto] = useState(false);
  const [libroEditar, setLibroEditar] = useState<Libro | null>(null);
  const [libroRegistrar, setLibroRegistrar] = useState<Libro | null>(null);
  const [libroCompletar, setLibroCompletar] = useState<Libro | null>(null);
  const [libroEliminar, setLibroEliminar] = useState<Libro | null>(null);
  const [sesionEditarCtx, setSesionEditarCtx] = useState<{
    libro: Libro;
    sesion: RegistroLectura;
  } | null>(null);
  const [sesionEliminarCtx, setSesionEliminarCtx] = useState<{
    libro: Libro;
    sesion: RegistroLectura;
  } | null>(null);

  const resumen = useMemo(() => {
    const registros = datos?.registros ?? [];
    const libros = datos?.libros ?? [];
    const minutosTotales = registros.reduce(
      (acum, registro) => acum + Math.max(0, registro.minutos),
      0,
    );
    const librosCompletados = libros.filter(
      (libro) => libro.estado === 'completado',
    ).length;
    const estadoCalculado = calcularEstadoBiblioteca(
      minutosTotales,
      librosCompletados,
    );
    const sesionesPorLibro = new Map<number, RegistroLectura[]>();
    for (const registro of registros) {
      const lista = sesionesPorLibro.get(registro.libroId) ?? [];
      lista.push(registro);
      sesionesPorLibro.set(registro.libroId, lista);
    }

    return {
      minutosTotales,
      librosCompletados,
      estadoCalculado,
      sesionesPorLibro,
    };
  }, [datos]);

  const librosFiltrados = useMemo(() => {
    const lista = datos?.libros ?? [];
    const consulta = busqueda.trim().toLowerCase();

    return lista
      .filter((libro) => {
        if (filtroEstado !== 'todos' && libro.estado !== filtroEstado) {
          return false;
        }
        if (!consulta) {
          return true;
        }
        return (
          libro.titulo.toLowerCase().includes(consulta) ||
          (libro.autor?.toLowerCase().includes(consulta) ?? false)
        );
      })
      .toSorted((a, b) => b.iniciadoEn - a.iniciadoEn);
  }, [datos, filtroEstado, busqueda]);

  const progresoVinculo = obtenerProgresoVinculo(
    datos?.bibliotecaria?.puntosVinculo ?? 0,
  );
  const infoEstado = obtenerInfoEstadoBiblioteca(
    resumen.estadoCalculado.estadoVisual,
  );
  const infoSiguiente = resumen.estadoCalculado.siguienteEstado
    ? obtenerInfoEstadoBiblioteca(resumen.estadoCalculado.siguienteEstado)
    : null;

  const saludoBibliotecaria = dialogosContenido.bienvenida.find(
    (item) => item.personajeId === 'bibliotecaria',
  );
  const nombreBibliotecaria =
    personajesContenido.find((pj) => pj.id === 'bibliotecaria')?.nombre ??
    'Bibliotecaria';

  const claveModalLibro = libroEditar
    ? `editar-${libroEditar.id}`
    : modalLibroAbierto
      ? 'crear-libro'
      : 'cerrado';

  function emitirAvisoDespuesDeCerrar(
    cerrarModal: () => void,
    aviso: NuevoAviso,
  ) {
    cerrarModal();
    window.setTimeout(() => {
      mostrarAviso(aviso);
    }, 0);
  }

  async function manejarGuardarLibro(valores: DatosFormularioLibro) {
    if (libroEditar?.id !== undefined) {
      await editarLibro(libroEditar.id, valores);
      emitirAvisoDespuesDeCerrar(
        () => {
          setModalLibroAbierto(false);
          setLibroEditar(null);
        },
        {
          titulo: 'Libro actualizado',
          detalle: `Se guardaron los cambios de «${valores.titulo}».`,
          tono: 'exito',
        },
      );
    } else {
      await crearLibro({
        titulo: valores.titulo,
        autor: valores.autor,
        paginasTotales: valores.paginasTotales,
        capituloActual: valores.capituloActual,
        portada: valores.portada,
      });
      setFiltroEstado('leyendo');
      emitirAvisoDespuesDeCerrar(
        () => {
          setModalLibroAbierto(false);
          setLibroEditar(null);
        },
        {
          titulo: 'Libro agregado',
          detalle: `«${valores.titulo}» ya está en tu biblioteca.`,
          tono: 'exito',
        },
      );
    }
  }

  async function manejarRegistrarSesion(valores: DatosFormularioSesion) {
    if (!libroRegistrar?.id) {
      return;
    }
    const tituloLibro = libroRegistrar.titulo;
    const resultado = await registrarSesionLectura({
      libroId: libroRegistrar.id,
      fecha: valores.fecha,
      minutos: valores.minutos,
      paginasLeidas: valores.paginasLeidas,
      capitulo: valores.capitulo,
      reflexion: valores.reflexion,
    });
    const etiquetaNuevoEstado = obtenerInfoEstadoBiblioteca(
      resultado.estadoBiblioteca,
    ).etiqueta;
    const detalleBase = `«${tituloLibro}» · +${resultado.puntosVinculoGanados} pts de vínculo con ${nombreBibliotecaria}.`;
    const aviso: NuevoAviso = resultado.cambioEstado
      ? {
          titulo: `¡La Biblioteca avanzó a «${etiquetaNuevoEstado}»!`,
          detalle: detalleBase,
          tono: 'restauracion',
        }
      : {
          titulo: 'Sesión de lectura registrada',
          detalle: detalleBase,
          tono: 'vinculo',
        };
    emitirAvisoDespuesDeCerrar(() => setLibroRegistrar(null), aviso);
  }

  async function manejarEditarSesion(valores: DatosFormularioSesion) {
    if (!sesionEditarCtx?.sesion.id) {
      return;
    }
    const tituloLibro = sesionEditarCtx.libro.titulo;
    await editarSesionLectura(sesionEditarCtx.sesion.id, {
      fecha: valores.fecha,
      minutos: valores.minutos,
      paginasLeidas: valores.paginasLeidas,
      capitulo: valores.capitulo,
      reflexion: valores.reflexion,
    });
    emitirAvisoDespuesDeCerrar(() => setSesionEditarCtx(null), {
      titulo: 'Sesión actualizada',
      detalle: `Se editó el registro de «${tituloLibro}».`,
      tono: 'exito',
    });
  }

  async function manejarCompletarLibro(notaFinal?: string) {
    if (!libroCompletar?.id) {
      return;
    }
    const tituloLibro = libroCompletar.titulo;
    const resultado = await completarLibro(libroCompletar.id, notaFinal);
    if (resultado.yaCompletado) {
      emitirAvisoDespuesDeCerrar(() => setLibroCompletar(null), {
        titulo: 'Libro ya completado',
        detalle: `«${tituloLibro}» ya figuraba en tu colección completada.`,
        tono: 'info',
      });
      return;
    }
    const etiquetaNuevoEstado = obtenerInfoEstadoBiblioteca(
      resultado.estadoBiblioteca,
    ).etiqueta;
    const minutosBonoLibro =
      balance.biblioteca.bonificacionLibroCompletado.minutosEquivalentes;
    const detalleBase = `«${tituloLibro}» · +${minutosBonoLibro} min equivalentes y +${resultado.bonificacionVinculo} pts de vínculo con ${nombreBibliotecaria}.`;
    const aviso: NuevoAviso = resultado.cambioEstado
      ? {
          titulo: `¡Libro completado y Biblioteca «${etiquetaNuevoEstado}»!`,
          detalle: detalleBase,
          tono: 'restauracion',
        }
      : {
          titulo: '¡Libro completado!',
          detalle: detalleBase,
          tono: 'restauracion',
        };
    emitirAvisoDespuesDeCerrar(() => setLibroCompletar(null), aviso);
  }

  async function manejarEliminarLibro() {
    if (!libroEliminar?.id) {
      return;
    }
    const titulo = libroEliminar.titulo;
    await eliminarLibro(libroEliminar.id);
    emitirAvisoDespuesDeCerrar(() => setLibroEliminar(null), {
      titulo: 'Libro eliminado',
      detalle: `Se eliminó «${titulo}» junto con sus sesiones asociadas.`,
      tono: 'info',
    });
  }

  async function manejarEliminarSesion() {
    if (!sesionEliminarCtx?.sesion.id) {
      return;
    }
    const titulo = sesionEliminarCtx.libro.titulo;
    await eliminarSesionLectura(sesionEliminarCtx.sesion.id);
    emitirAvisoDespuesDeCerrar(() => setSesionEliminarCtx(null), {
      titulo: 'Sesión eliminada',
      detalle: `Se eliminó la sesión de lectura de «${titulo}».`,
      tono: 'info',
    });
  }

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Biblioteca"
        descripcion="Gestioná tus libros, registrá sesiones de lectura y restaurá el edificio."
        acciones={
          <button
            type="button"
            onClick={() => {
              setLibroEditar(null);
              setModalLibroAbierto(true);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-95"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nuevo libro
          </button>
        }
      />

      {datos === undefined ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario" role="status">
            Cargando biblioteca…
          </p>
        </Tarjeta>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <ContenedorEscena
                titulo="Biblioteca"
                estadoTexto={`Estado: ${infoEstado.etiqueta}`}
                etapa={infoEstado.etapa}
                fondo={infoEstado.fondo}
              />

              {saludoBibliotecaria ? (
                <CajaDialogo
                  hablante={nombreBibliotecaria}
                  texto={saludoBibliotecaria.texto}
                  abiertoPorDefecto={false}
                  tituloResumen={`Mensaje de ${nombreBibliotecaria}`}
                />
              ) : null}
            </div>

            <Tarjeta className="flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-texto">
                    Restauración y vínculo
                  </h2>
                  <Insignia tono="restauracion">
                    {infoEstado.etiqueta} ({infoEstado.etapa})
                  </Insignia>
                </div>

                <BarraProgreso
                  valor={resumen.estadoCalculado.porcentajeProgreso}
                  maximo={100}
                  etiqueta={
                    infoSiguiente
                      ? `Progreso hacia «${infoSiguiente.etiqueta}»`
                      : 'Biblioteca completamente recuperada'
                  }
                  variante="restauracion"
                  detalle={`${resumen.estadoCalculado.porcentajeProgreso}%`}
                />

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <IndicadorRecurso
                    tipo="restauracion"
                    etiqueta="Minutos efectivos"
                    valor={resumen.estadoCalculado.minutosEfectivos}
                    subtexto={`${resumen.minutosTotales} leídos + bono`}
                  />
                  <IndicadorRecurso
                    tipo="restauracion"
                    etiqueta="Libros completados"
                    valor={resumen.librosCompletados}
                    subtexto={`+${balance.biblioteca.bonificacionLibroCompletado.minutosEquivalentes} min eq. c/u`}
                  />
                </div>

                {infoSiguiente ? (
                  <p className="text-xs text-texto-secundario">
                    Próximo hito: alcanzar{' '}
                    <strong className="text-texto tabular-nums">
                      {resumen.estadoCalculado.minutosObjetivoSiguiente} min
                      efectivos
                    </strong>{' '}
                    o{' '}
                    <strong className="text-texto tabular-nums">
                      {resumen.estadoCalculado.librosObjetivoSiguiente}{' '}
                      {resumen.estadoCalculado.librosObjetivoSiguiente === 1
                        ? 'libro completado'
                        : 'libros completados'}
                    </strong>
                    .
                  </p>
                ) : (
                  <p className="text-xs text-texto-secundario">
                    ¡La biblioteca está en su esplendor! Cada nueva lectura sigue
                    sumando vínculo y recuerdos.
                  </p>
                )}
              </div>

              <div className="space-y-2 border-t border-borde pt-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-texto">
                    Bibliotecaria
                  </span>
                  <span className="tabular-nums text-texto-secundario">
                    Vínculo nivel {progresoVinculo.nivelVinculo}
                  </span>
                </div>
                <BarraProgreso
                  valor={progresoVinculo.puntosEnNivelActual}
                  maximo={progresoVinculo.puntosPorNivel}
                  etiqueta="Vínculo con la Bibliotecaria"
                  variante="vinculo"
                  detalle={`${progresoVinculo.puntosEnNivelActual} / ${progresoVinculo.puntosPorNivel} pts`}
                />
              </div>
            </Tarjeta>
          </div>

          <search className="rounded-xl border border-borde bg-superficie p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-semibold text-texto-secundario">
                  Mostrar libros
                </legend>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { valor: 'leyendo', etiqueta: 'En lectura' },
                      {
                        valor: 'completado',
                        etiqueta: 'Colección completada',
                      },
                      { valor: 'todos', etiqueta: 'Todos' },
                    ] as const
                  ).map((opcion) => {
                    const activo = filtroEstado === opcion.valor;
                    return (
                      <label
                        key={opcion.valor}
                        className={[
                          'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors',
                          activo
                            ? 'border-acento bg-superficie-alt text-acento'
                            : 'border-borde bg-superficie text-texto hover:border-acento/60',
                        ].join(' ')}
                      >
                        <input
                          type="radio"
                          name={`${idFiltroGrupo}-filtro`}
                          value={opcion.valor}
                          checked={activo}
                          onChange={() => setFiltroEstado(opcion.valor)}
                          className="h-4 w-4 accent-acento"
                        />
                        <span>{opcion.etiqueta}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="w-full space-y-1.5 md:max-w-xs">
                <label
                  htmlFor={idBusqueda}
                  className="block text-xs font-semibold text-texto-secundario"
                >
                  Buscar por título o autor
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-texto-secundario"
                    aria-hidden="true"
                  />
                  <input
                    id={idBusqueda}
                    type="search"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Filtrar biblioteca…"
                    className="min-h-11 w-full rounded-lg border border-borde bg-superficie pl-9 pr-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
                  />
                </div>
              </div>
            </div>
          </search>

          <p className="flex items-center gap-1.5 text-xs text-texto-secundario">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Privacidad local: tus reflexiones de lectura se almacenan solo en
              este dispositivo y no se envían a ningún servidor.
            </span>
          </p>

          {librosFiltrados.length === 0 ? (
            <Tarjeta className="flex flex-col items-center gap-3 py-10 text-center">
              <BookOpen
                className="h-9 w-9 text-texto-secundario"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-texto">
                  {datos.libros.length === 0
                    ? 'Tu estantería está vacía'
                    : 'No hay libros que coincidan con este filtro'}
                </h3>
                <p className="text-sm text-texto-secundario">
                  {datos.libros.length === 0
                    ? 'Agregá tu primer libro para registrar sesiones y restaurar la biblioteca.'
                    : 'Probá cambiando el filtro o limpiando la búsqueda.'}
                </p>
              </div>
              {datos.libros.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setLibroEditar(null);
                    setModalLibroAbierto(true);
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Agregar primer libro
                </button>
              ) : null}
            </Tarjeta>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {librosFiltrados.map((libro) => (
                <TarjetaLibro
                  key={libro.id}
                  libro={libro}
                  sesiones={
                    libro.id !== undefined
                      ? (resumen.sesionesPorLibro.get(libro.id) ?? [])
                      : []
                  }
                  onRegistrarLectura={setLibroRegistrar}
                  onEditarLibro={(seleccionado) => {
                    setLibroEditar(seleccionado);
                    setModalLibroAbierto(true);
                  }}
                  onCompletarLibro={setLibroCompletar}
                  onEliminarLibro={setLibroEliminar}
                  onEditarSesion={(libroCtx, sesion) =>
                    setSesionEditarCtx({ libro: libroCtx, sesion })
                  }
                  onEliminarSesion={(libroCtx, sesion) =>
                    setSesionEliminarCtx({ libro: libroCtx, sesion })
                  }
                />
              ))}
            </div>
          )}
        </>
      )}

      {modalLibroAbierto ? (
        <DialogoFormularioLibro
          key={claveModalLibro}
          abierto={modalLibroAbierto}
          libroEditar={libroEditar}
          onCerrar={() => {
            setModalLibroAbierto(false);
            setLibroEditar(null);
          }}
          onGuardar={manejarGuardarLibro}
        />
      ) : null}

      {libroRegistrar ? (
        <DialogoSesionLectura
          key={`registrar-${libroRegistrar.id}`}
          abierto={Boolean(libroRegistrar)}
          tituloLibro={libroRegistrar.titulo}
          capituloSugerido={libroRegistrar.capituloActual}
          onCerrar={() => setLibroRegistrar(null)}
          onGuardar={manejarRegistrarSesion}
        />
      ) : null}

      {sesionEditarCtx ? (
        <DialogoSesionLectura
          key={`editar-sesion-${sesionEditarCtx.sesion.id}`}
          abierto={Boolean(sesionEditarCtx)}
          tituloLibro={sesionEditarCtx.libro.titulo}
          sesionEditar={sesionEditarCtx.sesion}
          onCerrar={() => setSesionEditarCtx(null)}
          onGuardar={manejarEditarSesion}
        />
      ) : null}

      {libroCompletar ? (
        <DialogoCompletarLibro
          key={`completar-${libroCompletar.id}`}
          abierto={Boolean(libroCompletar)}
          libro={libroCompletar}
          onCerrar={() => setLibroCompletar(null)}
          onConfirmar={manejarCompletarLibro}
        />
      ) : null}

      {libroEliminar ? (
        <DialogoConfirmarEliminacion
          key={`eliminar-libro-${libroEliminar.id}`}
          abierto={Boolean(libroEliminar)}
          titulo="Eliminar libro"
          mensaje={`¿Seguro que querés eliminar «${libroEliminar.titulo}»? También se borrarán sus sesiones de lectura asociadas y se recalculará el estado de la biblioteca.`}
          etiquetaConfirmar="Eliminar libro"
          onCerrar={() => setLibroEliminar(null)}
          onConfirmar={manejarEliminarLibro}
        />
      ) : null}

      {sesionEliminarCtx ? (
        <DialogoConfirmarEliminacion
          key={`eliminar-sesion-${sesionEliminarCtx.sesion.id}`}
          abierto={Boolean(sesionEliminarCtx)}
          titulo="Eliminar sesión de lectura"
          mensaje={`¿Seguro que querés eliminar la sesión del ${formatearFechaDDMMAAAA(sesionEliminarCtx.sesion.fecha) || sesionEliminarCtx.sesion.fecha} (${sesionEliminarCtx.sesion.minutos} min) en «${sesionEliminarCtx.libro.titulo}»?`}
          etiquetaConfirmar="Eliminar sesión"
          onCerrar={() => setSesionEliminarCtx(null)}
          onConfirmar={manejarEliminarSesion}
        />
      ) : null}
    </section>
  );
}
