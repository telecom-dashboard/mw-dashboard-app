import { Outlet } from "react-router-dom";
import ClientTopNav from "../client/ClientTopNav";

function ClientLayout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <ClientTopNav />

      <main className="p-3 md:p-4">
        <div className="mx-auto w-full max-w-full">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export default ClientLayout;