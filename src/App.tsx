import { VistaBiblioteca } from './features/biblioteca/VistaBiblioteca';
import { VistaCampana } from './features/campana/VistaCampana';
import { VistaNoEncontrada } from './features/errores/VistaNoEncontrada';
import { VistaExpedicion } from './features/expediciones/VistaExpedicion';
import { VistaHistorial } from './features/historial/VistaHistorial';
import { VistaMisiones } from './features/misiones/VistaMisiones';
import { VistaAventureros } from './features/personajes/VistaAventureros';
import { VistaPueblo } from './features/pueblo/VistaPueblo';
import { ProveedorAvisos } from './ui/componentes/AvisoFlotante';
import { ProveedorCinematica } from './ui/contenedores/ProveedorCinematica';
import { MarcoPrincipal } from './ui/layout/MarcoPrincipal';
import { useRutaActual, type EstadoRuta } from './ui/layout/navegacion';

function renderizarVista({ vista, rutaInvalida }: EstadoRuta) {
  switch (vista) {
    case 'pueblo':
      return <VistaPueblo />;
    case 'misiones':
      return <VistaMisiones />;
    case 'expedicion':
      return <VistaExpedicion />;
    case 'aventureros':
      return <VistaAventureros />;
    case 'biblioteca':
      return <VistaBiblioteca />;
    case 'historial':
      return <VistaHistorial />;
    case 'campana':
      return <VistaCampana />;
    case 'no-encontrada':
      return <VistaNoEncontrada rutaInvalida={rutaInvalida} />;
  }
}

export function App() {
  const rutaActual = useRutaActual();

  return (
    <ProveedorAvisos>
      <ProveedorCinematica>
        <MarcoPrincipal vistaActual={rutaActual.vista}>
          {renderizarVista(rutaActual)}
        </MarcoPrincipal>
      </ProveedorCinematica>
    </ProveedorAvisos>
  );
}

export default App;
