import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import ZimmerPage from '@/pages/ZimmerPage';
import LeistungenMedikamentePage from '@/pages/LeistungenMedikamentePage';
import KundenPage from '@/pages/KundenPage';
import TierePage from '@/pages/TierePage';
import AufenthaltePage from '@/pages/AufenthaltePage';
import PublicFormZimmer from '@/pages/public/PublicForm_Zimmer';
import PublicFormLeistungenMedikamente from '@/pages/public/PublicForm_LeistungenMedikamente';
import PublicFormKunden from '@/pages/public/PublicForm_Kunden';
import PublicFormTiere from '@/pages/public/PublicForm_Tiere';
import PublicFormAufenthalte from '@/pages/public/PublicForm_Aufenthalte';
// <public:imports>
// </public:imports>
// <custom:imports>
const TierAufnahmePage = lazy(() => import('@/pages/intents/TierAufnahmePage'));
const AufenthaltAbschlussPage = lazy(() => import('@/pages/intents/AufenthaltAbschlussPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a05a7fd0d3f7bd9bcf89818" element={<PublicFormZimmer />} />
              <Route path="public/6a05a80763a5a56e92842c14" element={<PublicFormLeistungenMedikamente />} />
              <Route path="public/6a05a80819f0d1fbba1dc88b" element={<PublicFormKunden />} />
              <Route path="public/6a05a80912cb08f6ed92b8a0" element={<PublicFormTiere />} />
              <Route path="public/6a05a809d7bdfe80e0a8eab7" element={<PublicFormAufenthalte />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="zimmer" element={<ZimmerPage />} />
                <Route path="leistungen-&-medikamente" element={<LeistungenMedikamentePage />} />
                <Route path="kunden" element={<KundenPage />} />
                <Route path="tiere" element={<TierePage />} />
                <Route path="aufenthalte" element={<AufenthaltePage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/tier-aufnahme" element={<Suspense fallback={null}><TierAufnahmePage /></Suspense>} />
                <Route path="intents/aufenthalt-abschluss" element={<Suspense fallback={null}><AufenthaltAbschlussPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
