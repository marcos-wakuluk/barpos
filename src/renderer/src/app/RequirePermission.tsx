import type { ReactNode } from 'react';
import { Alert, Container } from '@mantine/core';
import { useCan } from '../stores/session.store.js';

interface Props {
  readonly permission: string;
  readonly children: ReactNode;
}

/**
 * Oculta una pantalla para la que el usuario no tiene permiso.
 *
 * Es presentacion, no seguridad: el permiso real lo verifica el proceso
 * principal en cada llamada IPC. Aca solo se evita mostrarle a un cajero una
 * pantalla que no va a poder usar.
 */
export const RequirePermission = ({ permission, children }: Props): React.JSX.Element => {
  const can = useCan();

  if (!can(permission)) {
    return (
      <Container size="sm" py="xl">
        <Alert color="yellow" title="No tenes acceso a esta pantalla">
          Pedile a un encargado que te habilite el permiso <b>{permission}</b>.
        </Alert>
      </Container>
    );
  }

  return <>{children}</>;
};
