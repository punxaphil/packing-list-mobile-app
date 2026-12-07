import { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { AppLoadingState } from "./src/components/shared/AppLoadingState";
import { SHARED_LIST_PATH } from "./src/components/sharing/shareLink";
import { watchForWebUpdates } from "./src/web/checkForUpdate";
import "./src/i18n";
import "./src/web/webGlobals.css";

watchForWebUpdates();
const Page =
  window.location.pathname === SHARED_LIST_PATH
    ? lazy(() =>
        import("./src/components/sharing/SharedListPage").then(({ SharedListPage }) => ({ default: SharedListPage }))
      )
    : lazy(() => import("./src/navigation/App").then(({ App }) => ({ default: App })));
const root = ReactDOM.createRoot(document.getElementById("app") as HTMLElement);
root.render(
  <Suspense fallback={<AppLoadingState />}>
    <Page />
  </Suspense>
);
