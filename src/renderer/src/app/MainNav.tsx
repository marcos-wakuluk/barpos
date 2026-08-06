import { Button, Group } from '@mantine/core';
import { NavLink, useLocation } from 'react-router';
import { useCan } from '../stores/session.store.js';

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
  { to: '/categorias', label: 'Categorias', permission: 'catalog.write' },
  { to: '/productos', label: 'Productos', permission: 'catalog.write' },
  { to: '/diagnostico', label: 'Estado' },
  { to: '/usuarios', label: 'Usuarios', permission: 'user.manage' },
  { to: '/mi-pin', label: 'Mi PIN' },
];

/** Solo se muestra lo que el usuario puede usar. */
export const MainNav = (): React.JSX.Element => {
  const can = useCan();
  const { pathname } = useLocation();

  return (
    <Group gap={4}>
      {ITEMS.filter((item) => item.permission === undefined || can(item.permission)).map((item) => (
        <Button
          key={item.to}
          component={NavLink}
          to={item.to}
          size="sm"
          variant={pathname === item.to ? 'light' : 'subtle'}
        >
          {item.label}
        </Button>
      ))}
    </Group>
  );
};
