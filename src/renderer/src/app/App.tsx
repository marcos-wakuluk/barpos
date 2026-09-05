import { MantineProvider } from '@mantine/core';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { ChangePinPage } from '../features/auth/ChangePinPage.js';
import { BackupsPage } from '../features/backups/BackupsPage.js';
import { CashSessionPage } from '../features/cash/CashSessionPage.js';
import { CategoriesPage } from '../features/catalog/CategoriesPage.js';
import { CompanyPage } from '../features/company/CompanyPage.js';
import { ProductsPage } from '../features/catalog/ProductsPage.js';
import { DiagnosticsPage } from '../features/diagnostics/DiagnosticsPage.js';
import { NetworkPage } from '../features/network/NetworkPage.js';
import { OnboardingPage } from '../features/onboarding/OnboardingPage.js';
import { PosPage } from '../features/pos/PosPage.js';
import { PrintingPage } from '../features/printing/PrintingPage.js';
import { ReportsPage } from '../features/reports/ReportsPage.js';
import { UsersPage } from '../features/users/UsersPage.js';
import { AppShellLayout } from './AppShellLayout.js';
import { ErrorBoundary } from './ErrorBoundary.js';
import { FEATURE_MULTI_USER } from './feature-flags.js';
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
              <Route path="/bienvenida" element={<OnboardingPage />} />
              <Route path="/diagnostico" element={<DiagnosticsPage />} />
              <Route path="/mi-pin" element={<ChangePinPage />} />
              <Route
                path="/venta"
                element={
                  <RequirePermission permission="sale.register">
                    <PosPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/caja"
                element={
                  <RequirePermission permission="cash.open">
                    <CashSessionPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/reportes"
                element={
                  <RequirePermission permission="report.read">
                    <ReportsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/categorias"
                element={
                  <RequirePermission permission="catalog.write">
                    <CategoriesPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/productos"
                element={
                  <RequirePermission permission="catalog.write">
                    <ProductsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/backups"
                element={
                  <RequirePermission permission="backup.manage">
                    <BackupsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/impresion"
                element={
                  <RequirePermission permission="settings.manage">
                    <PrintingPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/empresa"
                element={
                  <RequirePermission permission="settings.manage">
                    <CompanyPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/red"
                element={
                  <RequirePermission permission="settings.manage">
                    <NetworkPage />
                  </RequirePermission>
                }
              />
              {FEATURE_MULTI_USER && (
                <Route
                  path="/usuarios"
                  element={
                    <RequirePermission permission="user.manage">
                      <UsersPage />
                    </RequirePermission>
                  }
                />
              )}
              <Route path="*" element={<Navigate to="/diagnostico" replace />} />
            </Route>
          </Routes>
        </SessionGate>
      </HashRouter>
    </ErrorBoundary>
  </MantineProvider>
);
