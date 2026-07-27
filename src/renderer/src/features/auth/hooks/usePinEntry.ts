/**
 * Reemplazado por `useNumericKeyboard` en el Sprint 2.
 *
 * Manejaba el estado del PIN ademas del teclado, lo que obligaba a que el
 * `onSubmit` del componente existiera antes que el hook, y ese orden invertido
 * forzaba a limpiar el PIN desde un efecto. Ahora el estado vive en el
 * componente y el hook solo escucha teclas.
 */
export {};
