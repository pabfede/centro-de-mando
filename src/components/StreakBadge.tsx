import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface StreakBadgeProps {
  streak: number;
  size?: 'small' | 'medium' | 'large';
}

export function StreakBadge({ streak, size = 'medium' }: StreakBadgeProps) {
  if (streak === 0) return null;

  const sizeStyles = {
    small: { badge: { width: 32, height: 32 }, emoji: 14, text: 11 },
    medium: { badge: { width: 40, height: 40 }, emoji: 18, text: 13 },
    large: { badge: { width: 56, height: 56 }, emoji: 24, text: 16 },
  };

  const style = sizeStyles[size];

  return (
    <View style={[styles.badge, style.badge]}>
      <Text style={[styles.emoji, { fontSize: style.emoji }]}>🔥</Text>
      <Text style={[styles.text, { fontSize: style.text }]}>{streak}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff5f0',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fed7aa',
    position: 'relative',
  },
  emoji: {
    marginBottom: -2,
  },
  text: {
    fontWeight: '700',
    color: '#ea580c',
  },
});
