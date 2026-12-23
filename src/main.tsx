import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { inicializarBaseDatos } from './db/baseDatos';
import './ui/tema.css';

inicializarBaseDatos().catch((error: unknown) => {
  console.error('Error al inicializar la base de datos local:', error);
});

const raiz = document.getElementById('root');
if (!raiz) {
  throw new Error('No se encontró el elemento raíz #root en index.html.');
}

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
