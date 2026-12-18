import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth/auth-context";
import { RecentAdminWatcher } from "@/components/admin/workspace-preferences";
import { AdminGlobalSearch } from "@/components/admin/global-search";

export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  component: AdminLayout,
});

function AdminLayout() {
  const { user, isStaff, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/auth" });
      return;
    }
    if (!isStaff) {
      navigate({ to: "/dashboard" });
    }
  }, [loading, user, isStaff, navigate]);

  if (loading || !user || !isStaff) return null;

  return (
    <>
      <Outlet />
      <AdminGlobalSearch />
      <RecentAdminWatcher />
    </>
  );
}
