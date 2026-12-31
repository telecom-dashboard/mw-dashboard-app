import { Suspense, lazy } from "react";
import { Navigate, createBrowserRouter } from "react-router-dom";

import ProtectedRoute from "../components/layout/ProtectedRoute";
import AdminLayout from "../components/layout/AdminLayout";
import ClientLayout from "../components/layout/ClientLayout";

import LoginPage from "../pages/LoginPage";
import UnauthorizedPage from "../pages/UnauthorizedPage";

const AdminDashboard = lazy(() => import("../pages/admin/AdminDashboard"));
const AdminMwLinkSummaryPage = lazy(() =>
  import("../pages/admin/AdminMwLinkSummaryPage")
);
const AdminMwTotalLinkPage = lazy(() =>
  import("../pages/admin/AdminMwTotalLinkPage")
);
const AdminSiteDependencyPage = lazy(() =>
  import("../pages/admin/AdminSiteDependencyPage")
);
const AdminSiteConnectivityPage = lazy(() =>
  import("../pages/admin/AdminSiteConnectivityPage")
);
const AdminLinkLevelPage = lazy(() =>
  import("../pages/admin/AdminLinkLevelPage")
);
const AdminUsersPage = lazy(() => import("../pages/admin/AdminUsersPage"));
const AdminAuditLogsPage = lazy(() =>
  import("../pages/admin/AdminAuditLogsPage")
);
const AdminClientPageBuilder = lazy(() =>
  import("../pages/admin/AdminClientPageBuilder")
);
const AdminTrackerUploadPage = lazy(() =>
  import("../pages/admin/AdminTrackerUploadPage")
);
const AdminMasterUploadPage = lazy(() =>
  import("../pages/admin/AdminMasterUploadPage")
);

const ClientHomePage = lazy(() => import("../pages/client/ClientHomePage"));
const ClientDynamicPage = lazy(() =>
  import("../pages/client/ClientDynamicPage")
);
const ClientHybridPage = lazy(() => import("../pages/client/ClientHybridPage"));
const SiteIssueCheckPage = lazy(() => import("../pages/SiteIssueCheckPage"));
const UtilizationCheckPage = lazy(() =>
  import("../pages/UtilizationCheckPage")
);
const ProtectionCheckPage = lazy(() => import("../pages/ProtectionCheckPage"));

function PageLoader() {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center gap-2.5 p-8 text-slate-500 dark:text-slate-400">
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-sky-200 border-t-sky-600 dark:border-slate-700 dark:border-t-sky-400" />
      <span className="text-xs font-medium">Loading workspace...</span>
    </div>
  );
}

function withSuspense(element) {
  return <Suspense fallback={<PageLoader />}>{element}</Suspense>;
}

const router = createBrowserRouter([
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/unauthorized",
    element: <UnauthorizedPage />,
  },
  {
    path: "/admin",
    element: (
      <ProtectedRoute allowedRoles={["admin"]}>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: withSuspense(<AdminDashboard />) },
      { path: "site-issue-check", element: withSuspense(<SiteIssueCheckPage />) },
      { path: "utilization-check", element: withSuspense(<UtilizationCheckPage />) },
      { path: "protection-links", element: withSuspense(<ProtectionCheckPage />) },
      { path: "site-issue-upload", element: withSuspense(<AdminTrackerUploadPage />) },
      {
        path: "master-upload",
        element: withSuspense(<AdminMasterUploadPage />),
      },
      {
        path: "link-summary",
        element: withSuspense(<AdminMwLinkSummaryPage />),
      },
      {
        path: "microwave-link-budgets",
        element: <Navigate to="/admin/link-summary" replace />,
      },
      {
        path: "mw-total-links",
        element: withSuspense(<AdminMwTotalLinkPage />),
      },
      {
        path: "site-connectivity",
        element: withSuspense(<AdminSiteConnectivityPage />),
      },
      {
        path: "site-dependencies",
        element: withSuspense(<AdminSiteDependencyPage />),
      },
      {
        path: "link-level",
        element: withSuspense(<AdminLinkLevelPage />),
      },
      { path: "client-pages", element: withSuspense(<AdminClientPageBuilder />) },
      { path: "users", element: withSuspense(<AdminUsersPage />) },
      { path: "audit-logs", element: withSuspense(<AdminAuditLogsPage />) },
    ],
  },
  {
    path: "/client",
    element: (
      <ProtectedRoute allowedRoles={["admin", "client"]}>
        <ClientLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: withSuspense(<ClientHomePage />) },
      { path: "site-issue-check", element: withSuspense(<SiteIssueCheckPage />) },
      { path: "utilization-check", element: withSuspense(<UtilizationCheckPage />) },
      { path: "protection-links", element: withSuspense(<ProtectionCheckPage />) },
      { path: "pages/:slug", element: withSuspense(<ClientDynamicPage />) },
      { path: "hybrid/:pageKey", element: withSuspense(<ClientHybridPage />) },
    ],
  },
  {
    path: "/client/pages/:slug",
    element: (
      <ProtectedRoute allowedRoles={["admin", "client"]}>
        {withSuspense(<ClientDynamicPage />)}
      </ProtectedRoute>
    ),
  },
  {
    path: "*",
    element: <LoginPage />,
  },
]);

export default router;
