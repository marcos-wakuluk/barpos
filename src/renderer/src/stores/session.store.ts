import { useCallback } from 'react';
import { create } from 'zustand';
import type { AuthSessionDto } from '@contracts/dto/auth.dto.js';

interface SessionState {
  readonly session: AuthSessionDto | null;
  /** `true` hasta que se resuelve la primera consulta al proceso principal. */
  readonly loading: boolean;
  readonly endedReason: 'logout' | 'inactivity' | null;
  setSession: (session: AuthSessionDto | null, reason?: 'logout' | 'inactivity') => void;
  setLoading: (loading: boolean) => void;
}

/**
 * Espejo de la sesion en el renderer.
 *
 * La fuente de verdad es el proceso principal: esto es una copia para pintar la
 * UI. Toda decision de seguridad se toma del otro lado, asi que manipular este
 * store desde las herramientas de desarrollo no habilita absolutamente nada.
 */
export const useSessionStore = create<SessionState>((set) => ({
  session: null,
  loading: true,
  endedReason: null,
  setSession: (session, reason) => {
    set({ session, loading: false, endedReason: session === null ? (reason ?? null) : null });
  },
  setLoading: (loading) => {
    set({ loading });
  },
}));

export const useSession = (): AuthSessionDto | null => useSessionStore((s) => s.session);

/**
 * Verificador de permisos para la UI.
 *
 * OJO con el patron: un selector de Zustand **debe devolver una referencia
 * estable**. Zustand compara el resultado con `Object.is` en cada notificacion;
 * si el selector construye un valor nuevo cada vez —una funcion, un objeto, un
 * array— siempre parece distinto y el componente entra en un bucle de renders
 * (React error #185, "Maximum update depth exceeded").
 *
 * Por eso se selecciona `session`, que es estable, y la funcion se memoiza
 * aparte. La version anterior devolvia una closure nueva desde el selector y
 * rompia la aplicacion apenas alguien iniciaba sesion.
 */
export const useCan = (): ((permission: string) => boolean) => {
  const session = useSessionStore((s) => s.session);

  return useCallback(
    (permission: string) => {
      if (session === null) {
        return false;
      }
      // El rol ADMIN lleva comodin: no enumera permisos, los tiene todos.
      if (session.isAdmin) {
        return true;
      }
      return session.permissions.includes(permission);
    },
    [session],
  );
};
