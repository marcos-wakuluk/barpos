import { useEffect, useRef, type ReactNode } from 'react';
import { Group, Loader } from '@mantine/core';
import { useNavigate } from 'react-router';
import type { AuthSessionDto } from '@contracts/dto/auth.dto.js';
import { invoke, onEvent } from '../shared/lib/ipc.js';
import { useSessionStore } from '../stores/session.store.js';
import { LoginPage } from '../features/auth/LoginPage.js';
import { landingRouteFor } from './landing-route.js';

/**
 * Lleva a cada usuario a su pantalla inicial al entrar.
 *
 * La ruta sobrevive al cierre de sesion —el hash de la URL no se limpia solo—,
 * asi que sin esto el que entra hereda la ultima pantalla del anterior. Se
 * dispara solo cuando cambia el usuario, no en cada render: navegar de mas le
 * robaria la navegacion al que ya esta trabajando.
 */
const useLandingRedirect = (session: AuthSessionDto | null): void => {
  const navigate = useNavigate();
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    if (session === null) {
      lastUserId.current = null;
      return;
    }
    if (lastUserId.current === session.userId) {
      return;
    }

    lastUserId.current = session.userId;

    // Solo un administrador ve el asistente: es quien configura la
    // instalacion, no quien va a estar vendiendo toda la noche.
    if (!session.isAdmin) {
      void navigate(landingRouteFor(session), { replace: true });
      return;
    }

    invoke('onboarding.status')
      .then((status) => {
        void navigate(status.completed ? landingRouteFor(session) : '/bienvenida', {
          replace: true,
        });
      })
      .catch(() => {
        void navigate(landingRouteFor(session), { replace: true });
      });
  }, [session, navigate]);
};

/**
 * Puerta de entrada de la aplicacion.
 *
 * Sin sesion, lo unico que se renderiza es el login. No es una medida de
 * seguridad —esa vive en el proceso principal (ver `accessMiddleware`)— sino de
 * coherencia: sin esto, la UI intentaria pintar pantallas cuyos datos el main
 * va a rechazar.
 */
export const SessionGate = ({ children }: { readonly children: ReactNode }): React.JSX.Element => {
  const session = useSessionStore((s) => s.session);
  const loading = useSessionStore((s) => s.loading);
  const setSession = useSessionStore((s) => s.setSession);

  useLandingRedirect(session);

  useEffect(() => {
    let cancelled = false;

    invoke('auth.session')
      .then((current) => {
        if (!cancelled) {
          setSession(current);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSession(null);
        }
      });

    // El main es la fuente de verdad: si cierra la sesion por inactividad, la
    // UI se entera por push y no por polling.
    const unsubscribe = onEvent('auth.sessionChanged', (event) => {
      setSession(event.session, event.reason === 'inactivity' ? 'inactivity' : 'logout');
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [setSession]);

  if (loading) {
    return (
      <Group justify="center" mt="20vh">
        <Loader size="lg" />
      </Group>
    );
  }

  return session === null ? <LoginPage /> : <>{children}</>;
};
