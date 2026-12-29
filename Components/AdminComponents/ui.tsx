import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardTypeOptions, Platform, StyleProp, StyleSheet, Text, TextInput,
  TouchableOpacity, View, ViewStyle,
} from 'react-native';

const light = {
  dark: false, background: '#f5f7fb', card: '#ffffff', text: '#111827', muted: '#6b7280',
  border: '#e5e7eb', accent: '#007AFF', danger: '#dc2626', success: '#16a34a', input: '#f3f4f6',
};
const dark: typeof light = {
  dark: true, background: '#121212', card: '#1e1e1e', text: '#f3f4f6', muted: '#9ca3af',
  border: '#2f2f2f', accent: '#4da6ff', danger: '#f87171', success: '#4ade80', input: '#2a2a2a',
};

export type AdminTheme = typeof light;

export const useAdminTheme = (): AdminTheme => {
  const [theme, setTheme] = useState(light);
  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('ThemeMode').then((mode) => setTheme(mode === '2' ? dark : light));
    }, []),
  );
  return theme;
};

/** Loads data every time the screen gains focus, and on demand. */
export const useLoader = <T,>(load: () => Promise<T>, onError: (message: string) => void) => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const handlers = useRef({ load, onError });
  handlers.current = { load, onError };

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await handlers.current.load());
    } catch (error: any) {
      handlers.current.onError(error?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  return { data, loading, reload, setData };
};

export const useToast = () => {
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const show = useCallback((message: string, type: 'success' | 'error' = 'success') => setToast({ message, type }), []);
  const hide = useCallback(() => setToast(null), []);
  return { toast, show, hide };
};

export const confirmAction = (title: string, message: string, onConfirm: () => void) => {
  if (Platform.OS === 'web') {
    if (globalThis.confirm(`${title}\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Confirm', style: 'destructive', onPress: onConfirm },
  ]);
};

export const Card = ({ theme, children, style }: { theme: AdminTheme; children: React.ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }, style]}>{children}</View>
);

export const Button = ({ theme, title, onPress, icon, variant = 'primary', busy, style }: {
  theme: AdminTheme; title: string; onPress: () => void; icon?: React.ComponentProps<typeof Ionicons>['name'];
  variant?: 'primary' | 'outline' | 'danger'; busy?: boolean; style?: StyleProp<ViewStyle>;
}) => {
  const color = variant === 'primary' ? '#fff' : variant === 'danger' ? theme.danger : theme.accent;
  return (
    <TouchableOpacity
      style={[
        styles.button,
        variant === 'primary' ? { backgroundColor: theme.accent, borderColor: theme.accent } : { borderColor: color },
        busy && { opacity: 0.6 },
        style,
      ]}
      onPress={onPress}
      disabled={busy}
    >
      {busy ? <ActivityIndicator color={color} /> : (
        <>
          {icon && <Ionicons name={icon} size={18} color={color} />}
          <Text style={[styles.buttonText, { color }]}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};

export const Chip = ({ theme, label, selected, onPress, color }: {
  theme: AdminTheme; label: string; selected: boolean; onPress: () => void; color?: string;
}) => (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.chip, { borderColor: color ?? theme.accent }, selected && { backgroundColor: color ?? theme.accent }]}
  >
    <Text style={{ color: selected ? '#fff' : color ?? theme.accent, fontWeight: '600', fontSize: 12 }}>{label}</Text>
  </TouchableOpacity>
);

export const Field = ({ theme, label, value, onChangeText, multiline, keyboardType, placeholder }: {
  theme: AdminTheme; label: string; value: string; onChangeText: (value: string) => void;
  multiline?: boolean; keyboardType?: KeyboardTypeOptions; placeholder?: string;
}) => (
  <View style={{ marginBottom: 12 }}>
    <Text style={[styles.label, { color: theme.muted }]}>{label}</Text>
    <TextInput
      style={[
        styles.input,
        { backgroundColor: theme.input, color: theme.text, borderColor: theme.border },
        multiline && { minHeight: 90, textAlignVertical: 'top' },
      ]}
      value={value}
      onChangeText={onChangeText}
      multiline={multiline}
      keyboardType={keyboardType}
      placeholder={placeholder}
      placeholderTextColor={theme.muted}
      accessibilityLabel={label}
    />
  </View>
);

export const Empty = ({ theme, text }: { theme: AdminTheme; text: string }) => (
  <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 40 }}>{text}</Text>
);

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 12 },
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 14,
  },
  buttonText: { fontWeight: '700' },
  chip: { borderWidth: 1, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12, marginRight: 8, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
});

export const screen = StyleSheet.create({
  root: { flex: 1, paddingTop: 44 },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '800', paddingHorizontal: 16, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
