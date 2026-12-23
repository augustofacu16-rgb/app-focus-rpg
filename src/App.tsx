import { VistaBiblioteca } from './features/biblioteca/VistaBiblioteca';
import { VistaExpedicion } from './features/expediciones/VistaExpedicion';
import { VistaHistorial } from './features/historial/VistaHistorial';
import { VistaMisiones } from './features/misiones/VistaMisiones';
import { VistaAventureros } from './features/personajes/VistaAventureros';
import { VistaPueblo } from './features/pueblo/VistaPueblo';
import { MarcoPrincipal } from './ui/layout/MarcoPrincipal';
import { useVistaActual, type IdVista } from './ui/layout/navegacion';

function renderizarVista(vista: IdVista) {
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
  }
}

export function App() {
  const vistaActual = useVistaActual();

  return (
    <MarcoPrincipal vistaActual={vistaActual}>
      {renderizarVista(vistaActual)}
    </MarcoPrincipal>
  );
}

export default App;
