import { type FormEvent, useId, useRef, useState } from 'react';
import personajesContenido from '../../content/personajes.json';
import { guardarNombreJugador } from '../../db/operaciones';
import { LIMITES_TEXTO, validarNombreJugador } from '../../domain/validacion';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { Insignia } from '../../ui/componentes/Insignia';
import { MensajeErrorCampo } from '../../ui/componentes/MensajeErrorCampo';
import { resolverCandidatosSprite } from '../../ui/contenedores/resolucionAssets';

/** Propiedades del diálogo modal para capturar o editar el nombre del protagonista. */
export interface PropiedadesDialogoNombreJugador {
  abierto: boolean;
  modo: 'inicial' | 'edicion';
  nombreActual?: string;
  onCerrar: () => void;
  onGuardado?: (nombreLimpio: string) => void;
}

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

interface PropiedadesRetratoGuia {
  nombre: string;
  sprite?: string;
}

function RetratoGuia({ nombre, sprite }: PropiedadesRetratoGuia) {
  const candidatos = resolverCandidatosSprite(sprite, 'feliz');
  const claveCandidatos = candidatos.join('|');
  const [estadoFallo, setEstadoFallo] = useState<{
    clave: string;
    indice: number;
  }>({ clave: claveCandidatos, indice: 0 });

  const indiceActual =
    estadoFallo.clave === claveCandidatos ? estadoFallo.indice : 0;
  const rutaActual = candidatos[indiceActual] ?? null;

  return (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-borde bg-superficie text-sm font-bold text-texto">
      {rutaActual ? (
        <img
          src={rutaActual}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-top"
          onError={() =>
            setEstadoFallo({
              clave: claveCandidatos,
              indice: indiceActual + 1,
            })
          }
        />
      ) : (
        <span aria-hidden="true">{obtenerIniciales(nombre)}</span>
      )}
    </span>
  );
}

interface PropiedadesFormularioNombre {
  modo: 'inicial' | 'edicion';
  nombreInicial: string;
  nombreGuia: string;
  spriteGuia?: string;
  onCerrar: () => void;
  onGuardado?: (nombreLimpio: string) => void;
}

function FormularioNombreJugador({
  modo,
  nombreInicial,
  nombreGuia,
  spriteGuia,
  onCerrar,
  onGuardado,
}: PropiedadesFormularioNombre) {
  const idInput = useId();
  const idAyuda = useId();
  const idError = useId();
  const refInput = useRef<HTMLInputElement>(null);

  const [valor, setValor] = useState(nombreInicial);
  const [tocado, setTocado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const mensajeSaludo =
    modo === 'inicial'
      ? '¡Hola! Antes de empezar tu recorrido por el pueblo, contame cómo querés que te llamemos.'
      : '¿Querés actualizar cómo te llamamos en el pueblo? Escribí tu nuevo nombre y lo guardamos acá.';

  function manejarCambio(nuevoValor: string) {
    setValor(nuevoValor);
    setTocado(true);

    if (error) {
      const resultado = validarNombreJugador(nuevoValor);
      setError(
        resultado.ok
          ? null
          : (resultado.error ?? 'Ingresá tu nombre para continuar.'),
      );
    }
  }

  function manejarBlur() {
    if (!tocado) {
      return;
    }
    const resultado = validarNombreJugador(valor);
    setError(
      resultado.ok
        ? null
        : (resultado.error ?? 'Ingresá tu nombre para continuar.'),
    );
  }

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (guardando) {
      return;
    }

    setTocado(true);
    const resultado = validarNombreJugador(valor);
    if (!resultado.ok) {
      setError(resultado.error ?? 'Ingresá tu nombre para continuar.');
      refInput.current?.focus();
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      const nombreLimpio = await guardarNombreJugador(valor);
      onGuardado?.(nombreLimpio);
      onCerrar();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar tu nombre. Intentá de nuevo.',
      );
      refInput.current?.focus();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-borde bg-superficie-alt p-3.5">
        <RetratoGuia nombre={nombreGuia} sprite={spriteGuia} />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-semibold text-texto">{nombreGuia}</p>
            <Insignia tono="neutro">Guía</Insignia>
          </div>
          <p className="text-sm leading-relaxed text-texto-secundario">
            {mensajeSaludo}
          </p>
        </div>
      </div>

      <form onSubmit={(e) => void manejarEnvio(e)} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={idInput}
              className="text-sm font-medium text-texto"
            >
              Tu nombre
            </label>
            <span className="text-xs font-medium tabular-nums text-texto-secundario">
              {valor.length} / {LIMITES_TEXTO.nombreJugador}
            </span>
          </div>

          <input
            ref={refInput}
            id={idInput}
            name="nombreJugador"
            type="text"
            required
            maxLength={LIMITES_TEXTO.nombreJugador}
            autoComplete="nickname"
            enterKeyHint="done"
            autoFocus
            value={valor}
            onChange={(e) => manejarCambio(e.target.value)}
            onBlur={manejarBlur}
            placeholder="Ej.: Alex, Sam, Lua…"
            aria-invalid={error ? true : false}
            aria-describedby={error ? idError : idAyuda}
            className="min-h-11 w-full rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-base text-texto placeholder:text-texto-secundario"
          />

          <p id={idAyuda} className="text-xs text-texto-secundario">
            Se guarda solo en este dispositivo y podés cambiarlo cuando quieras.
          </p>

          <MensajeErrorCampo id={idError} mensaje={error} />
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
          <button
            type="button"
            disabled={guardando}
            onClick={onCerrar}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento disabled:opacity-60"
          >
            {modo === 'inicial' ? 'Omitir por ahora' : 'Cancelar'}
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90 disabled:opacity-60"
          >
            {guardando
              ? 'Guardando…'
              : modo === 'inicial'
                ? 'Comenzar aventura'
                : 'Guardar nombre'}
          </button>
        </div>
      </form>
    </div>
  );
}

/** Diálogo modal accesible para configurar o editar el nombre del protagonista. */
export function DialogoNombreJugador({
  abierto,
  modo,
  nombreActual,
  onCerrar,
  onGuardado,
}: PropiedadesDialogoNombreJugador) {
  const guia = personajesContenido.find((pj) => pj.id === 'guia');
  const nombreGuia = guia?.nombre ?? 'Guía';

  return (
    <DialogoModal
      abierto={abierto}
      titulo={
        modo === 'inicial'
          ? '¡Te damos la bienvenida!'
          : 'Nombre del protagonista'
      }
      descripcion={
        modo === 'inicial'
          ? 'Elegí cómo querés que te saluden en esta aventura.'
          : 'Personalizá el nombre que usan tus compañeros en los diálogos.'
      }
      cerrarAlClickFuera={modo === 'edicion'}
      className="w-[min(92vw,32rem)]"
      onCerrar={onCerrar}
    >
      {abierto ? (
        <FormularioNombreJugador
          key={`${modo}:${nombreActual ?? ''}`}
          modo={modo}
          nombreInicial={nombreActual ?? ''}
          nombreGuia={nombreGuia}
          spriteGuia={guia?.sprite}
          onCerrar={onCerrar}
          onGuardado={onGuardado}
        />
      ) : null}
    </DialogoModal>
  );
}
