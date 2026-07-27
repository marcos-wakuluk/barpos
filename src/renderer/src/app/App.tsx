import { MantineProvider } from '@mantine/core';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { ChangePinPage } from '../features/auth/ChangePinPage.js';
import { DiagnosticsPage } from '../features/diagnostics/DiagnosticsPage.js';
import { UsersPage } from '../features/users/UsersPage.js';
import { AppShellLayout } from './AppShellLayout.js';
import { ErrorBoundary } from './ErrorBoundary.js';
import { RequirePermission } from './RequirePermission.js';
import { SessionGate } from './SessionGate.js';
import { theme } from './theme.js';

/**
 * Enrutado por hash: la app se carga con file:// cuando esta empaquetada, y el
 * history API del navegador no funciona sobre ese esquema.
 */
export const App = (): React.JSX.Element => (
  <MantineProvider theme={theme} forceColorScheme="dark">
    <ErrorBoundary>
      <HashRouter>
        <SessionGate>
          <Routes>
            <Route element={<AppShellLayout />}>
              <Route path="/diagnostico" element={<DiagnosticsPage />} />
              <Route path="/mi-pin" element={<ChangePinPage />} />
              <Route
                path="/usuarios"
                element={
                  <RequirePermission permission="user.manage">
                    <UsersPage />
                  </RequirePermission>
                }
              />
              <Route path="*" element={<Navigate to="/diagnostico" replace />} />
            </Route>
          </Routes>
        </SessionGate>
      </HashRouter>
    </ErrorBoundary>
  </MantineProvider>
);
