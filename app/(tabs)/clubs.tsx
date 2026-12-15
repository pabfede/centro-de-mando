import { SafeAreaView } from 'react-native-safe-area-context';
import { HabitClubs } from '../../src/pages/HabitClubs';

export default function ClubsScreen() {
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={{ flex: 1 }}>
      <HabitClubs />
    </SafeAreaView>
  );
}
