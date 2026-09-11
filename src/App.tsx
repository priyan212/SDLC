import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./routes/AppLayout";
import LedgerPage from "./routes/LedgerPage";
import WhatIfPage from "./routes/WhatIfPage";
import RecoveryPage from "./routes/RecoveryPage";
import DashboardPage from "./routes/DashboardPage";
import InsightsPage from "./routes/InsightsPage";
import AssistantPage from "./routes/AssistantPage";

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/ledger" replace />} />
        <Route path="ledger" element={<LedgerPage />} />
        <Route path="what-if" element={<WhatIfPage />} />
        <Route path="recovery" element={<RecoveryPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="insights" element={<InsightsPage />} />
        <Route path="assistant" element={<AssistantPage />} />
      </Route>
    </Routes>
  );
}
