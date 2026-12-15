import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: 'Calendario' }} />
      <Tabs.Screen name="kanban" options={{ title: 'Kanban' }} />
      <Tabs.Screen name="habits" options={{ title: 'Hábitos' }} />
      <Tabs.Screen name="clubs" options={{ title: 'Comunidad' }} />
      <Tabs.Screen name="inbox" options={{ title: 'Captura' }} />
    </Tabs>
  );
}
