import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicOnlyRoute } from './components/common/RouteGuards';
import Spinner from './components/common/Spinner';
import AppLayout from './layouts/AppLayout';
import Login from './pages/Login';

// Charts (Recharts) are only needed after sign-in — split them out of the login bundle.
const Overview = lazy(() => import('./pages/Overview'));
const CrowdEntries = lazy(() => import('./pages/CrowdEntries'));

const PageFallback = () => (
  <div className="flex min-h-[50vh] items-center justify-center text-brand-600">
    <Spinner label="Loading…" />
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<Login />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/overview" element={<Suspense fallback={<PageFallback />}><Overview /></Suspense>} />
              <Route path="/entries" element={<Suspense fallback={<PageFallback />}><CrowdEntries /></Suspense>} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/overview" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
