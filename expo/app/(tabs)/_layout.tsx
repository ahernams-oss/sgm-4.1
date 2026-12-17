import { Redirect } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";

import { useSession } from "@/lib/supabase-auth";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function AbasLayout() {
  const { session, loading } = useSession();
  const cores = useThemeColors();
  if (loading) return null;
  if (!session) return <Redirect href="/login" />;
  return (
    <NativeTabs tintColor={cores.primary} indicatorColor={cores.secondary} labelVisibilityMode="labeled">
      {tabs.map((aba) => (
        <NativeTabs.Trigger key={aba.name} name={aba.name}>
          <NativeTabs.Trigger.Icon sf={aba.sf} md={aba.md} />
          <NativeTabs.Trigger.Label>{aba.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
