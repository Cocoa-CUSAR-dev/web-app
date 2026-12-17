import AuthWrapper from "@/providers/wrapper/AuthWrapper";

// Changing what is recorded is admin only (update:system_config:all).
function SystemLogSettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthWrapper
      redirectNotAllowUrl="/system-log"
      allowRoles={["admin"]}
      requireResetPasswordCheck={true}
    >
      {children}
    </AuthWrapper>
  );
}

export default SystemLogSettingsLayout;
