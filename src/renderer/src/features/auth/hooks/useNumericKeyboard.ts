import { useEffect, useRef } from 'react';

export interface NumericKeyboardHandlers {
  readonly onDigit: (digit: string) => void;
  readonly onBackspace: () => void;
  readonly onClear: () => void;
  readonly onEnter: () => void;
}

/**
 * Puente entre el teclado fisico y el pad en pantalla.
 *
 * Muchas barras terminan usando un teclado numerico USB porque es mas rapido
 * que cualquier pantalla tactil (docs/08). Este hook solo escucha teclas y
 * delega: el estado del PIN vive en el componente, de modo que hay una unica
 * fuente de verdad para lo que se marco.
 */
export const useNumericKeyboard = (handlers: NumericKeyboardHandlers, enabled = true): void => {
  // Los handlers cambian en cada render; guardarlos en un ref evita montar y
  // desmontar el listener del documento en cada tecla.
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  }, [handlers]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (/^\d$/.test(event.key)) {
        ref.current.onDigit(event.key);
      } else if (event.key === 'Backspace') {
        ref.current.onBackspace();
      } else if (event.key === 'Escape') {
        ref.current.onClear();
      } else if (event.key === 'Enter') {
        ref.current.onEnter();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled]);
};
