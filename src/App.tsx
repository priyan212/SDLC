import { Route, Routes } from "react-router-dom";
import AppLayout from "./routes/AppLayout";
import LedgerPage from "./routes/LedgerPage";
import WhatIfPage from "./routes/WhatIfPage";
import RecoveryPage from "./routes/RecoveryPage";
import DashboardPage from "./routes/DashboardPage";
import InsightsPage from "./routes/InsightsPage";
import AssistantPage from "./routes/AssistantPage";
import LoginPage from "./routes/LoginPage";
import RequireAuth from "./routes/RequireAuth";
import RequireRole from "./routes/RequireRole";
import RoleHome from "./routes/RoleHome";

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<RoleHome />} />

          <Route element={<RequireRole roles={["student"]} />}>
            <Route path="ledger" element={<LedgerPage />} />
            <Route path="what-if" element={<WhatIfPage />} />
            <Route path="recovery" element={<RecoveryPage />} />
            <Route path="assistant" element={<AssistantPage />} />
          </Route>

          <Route element={<RequireRole roles={["faculty", "admin"]} />}>
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="insights" element={<InsightsPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
