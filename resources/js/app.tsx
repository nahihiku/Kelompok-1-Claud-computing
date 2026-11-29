import "./bootstrap";
import "../css/app.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import RuangKitaDashboard from "@/components/ruangkita-dashboard";

const rootEl = document.getElementById("app");

if (rootEl) {
  const workspaceName = rootEl.dataset.workspace || "RuangKita";
  const userName = rootEl.dataset.user || "Muh Naufal";
  const appVersion = rootEl.dataset.version || "dev";

  createRoot(rootEl).render(
    <StrictMode>
      <RuangKitaDashboard
        workspaceName={workspaceName}
        userName={userName}
        appVersion={appVersion}
      />
    </StrictMode>
  );
}
