import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { useSession } from "@/lib/supabase-auth";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function AbasLayoutWeb() {
  const { session, loading } = useSession();
  const cores = useThemeColors();
  if (loading) return null;
  if (!session) return <Redirect href="/login" />;
  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarActiveTintColor: cores.primary }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      {tabs.map((aba) => (
        <Tabs.Screen
          key={aba.name}
          name={aba.name}
          options={{
            title: aba.title,
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: aba.web }} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
