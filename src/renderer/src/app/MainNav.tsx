import { Button, Group, ScrollArea } from '@mantine/core';
import { NavLink, useLocation } from 'react-router';
import { useCan } from '../stores/session.store.js';
import { FEATURE_MULTI_USER } from './feature-flags.js';

interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly permission?: string;
}

const ITEMS: readonly NavItem[] = [
  { to: '/venta', label: 'Venta', permission: 'sale.register' },
  { to: '/caja', label: 'Caja', permission: 'cash.open' },
  { to: '/reportes', label: 'Reportes', permission: 'report.read' },
  { to: '/backups', label: 'Backups', permission: 'backup.manage' },
  { to: '/impresion', label: 'Impresion', permission: 'settings.manage' },
  { to: '/empresa', label: 'Empresa', permission: 'settings.manage' },
  { to: '/red', label: 'Red', permission: 'settings.manage' },
  { to: '/categorias', label: 'Categorias', permission: 'catalog.write' },
  { to: '/productos', label: 'Productos', permission: 'catalog.read' },
  { to: '/diagnostico', label: 'Estado' },
  ...(FEATURE_MULTI_USER
    ? [{ to: '/usuarios', label: 'Usuarios', permission: 'user.manage' }]
    : []),
  { to: '/mi-pin', label: 'Mi PIN' },
];

/** Solo se muestra lo que el usuario puede usar. */
export const MainNav = (): React.JSX.Element => {
  const can = useCan();
  const { pathname } = useLocation();

  return (
    <ScrollArea type="auto" scrollbarSize={6} offsetScrollbars={false}>
      <Group gap={4} wrap="nowrap" py={4}>
        {ITEMS.filter((item) => item.permission === undefined || can(item.permission)).map(
          (item) => (
            <Button
              key={item.to}
              component={NavLink}
              to={item.to}
              size="sm"
              px="xs"
              variant={pathname === item.to ? 'light' : 'subtle'}
              style={{ flexShrink: 0 }}
            >
              {item.label}
            </Button>
          ),
        )}
      </Group>
    </ScrollArea>
  );
};
