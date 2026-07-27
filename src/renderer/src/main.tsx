import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@mantine/core/styles.css';
import { App } from './app/App.js';

const container = document.getElementById('root');
if (container === null) {
  throw new Error('No se encontro el nodo raiz de la aplicacion.');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
