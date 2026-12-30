import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Animated, Image, Modal, Platform, ScrollView, StyleProp, StyleSheet, Text,
  TextInput, TextInputProps, TextStyle, TouchableOpacity, View, ViewStyle,
} from 'react-native';
import { isRTL, t } from '@/i18n';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { closeDialog, useAppStore } from '@/store/app';
import { Pop, PressableScale, reducedMotion, spring } from './motion';
import { effectivePriceOf, formatMoney } from '@/utils/shop';
import { radius, useColors } from '@/theme';

export { Sheet } from './Sheet';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const Txt = ({ children, size = 14, weight = '400', color, muted, center, lines, style }: {
  children: React.ReactNode; size?: number; weight?: TextStyle['fontWeight']; color?: string;
  muted?: boolean; center?: boolean; lines?: number; style?: StyleProp<TextStyle>;
}) => {
  const c = useColors();
  return (
    <Text
      numberOfLines={lines}
      style={[{ fontSize: size, fontWeight: weight, color: color ?? (muted ? c.muted : c.text) }, center && { textAlign: 'center' }, style]}
    >
      {children}
    </Text>
  );
};

type Variant = 'primary' | 'accent' | 'outline' | 'soft' | 'danger' | 'ghost';

export const Button = ({ title, onPress, icon, variant = 'primary', busy, disabled, small, style }: {
  title: string; onPress: () => void; icon?: IconName; variant?: Variant; busy?: boolean; disabled?: boolean;
  small?: boolean; style?: StyleProp<ViewStyle>;
}) => {
  const c = useColors();
  const look = {
    primary: { bg: c.primary, border: c.primary, fg: c.onPrimary },
    accent: { bg: c.accentFill, border: c.accentFill, fg: '#fff' },
    outline: { bg: 'transparent', border: c.border, fg: c.text },
    soft: { bg: c.primarySoft, border: c.primarySoft, fg: c.primary },
    danger: { bg: c.dangerSoft, border: c.dangerSoft, fg: c.danger },
    ghost: { bg: 'transparent', border: 'transparent', fg: c.primary },
  }[variant];
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      disabled={busy || disabled}
      style={[styles.button, small && styles.buttonSmall, { backgroundColor: look.bg, borderColor: look.border }, (busy || disabled) && { opacity: 0.55 }, style]}
    >
      {busy ? <ActivityIndicator color={look.fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={look.fg} /> : null}
          <Text style={{ color: look.fg, fontWeight: '700', fontSize: small ? 13 : 15 }}>{title}</Text>
        </>
      )}
    </PressableScale>
  );
};

export const IconButton = ({ icon, onPress, label, color, badge, filled, size = 20, style }: {
  icon: IconName; onPress: () => void; label: string; color?: string; badge?: number; filled?: boolean; size?: number;
  style?: StyleProp<ViewStyle>;
}) => {
  const c = useColors();
  return (
    <PressableScale
      scaleTo={0.85}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={[styles.iconButton, filled && { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }, style]}
    >
      <Ionicons name={icon} size={size} color={color ?? c.text} />
      {badge ? (
        <Pop value={badge} style={[styles.iconBadge, { backgroundColor: c.accentFill }]}>
          <Text style={styles.iconBadgeText}>{badge > 99 ? '99+' : badge}</Text>
        </Pop>
      ) : null}
    </PressableScale>
  );
};

export const Input = ({ label, error, icon, right, style, containerStyle, multiline, ...props }: TextInputProps & {
  label?: string; error?: string; icon?: IconName; right?: React.ReactNode; containerStyle?: StyleProp<ViewStyle>;
}) => {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[{ marginBottom: 14 }, containerStyle]}>
      {label ? <Txt size={13} weight="600" muted style={{ marginBottom: 6 }}>{label}</Txt> : null}
      <View style={[styles.inputBox, { backgroundColor: c.surface, borderColor: error ? c.danger : focused ? c.primary : c.border }, multiline && { alignItems: 'flex-start' }]}>
        {icon ? <Ionicons name={icon} size={18} color={c.muted} style={multiline && { marginTop: 14 }} /> : null}
        <TextInput
          accessibilityLabel={label ?? props.placeholder}
          placeholderTextColor={c.muted}
          multiline={multiline}
          style={[styles.input, { color: c.text, textAlign: isRTL() ? 'right' : 'left' }, multiline && styles.multiline, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object), style]}
          {...props}
          onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
        />
        {right}
      </View>
      {error ? <Txt size={12} color={c.danger} style={{ marginTop: 4 }}>{error}</Txt> : null}
    </View>
  );
};

export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, style]}>{children}</View>;
};

export const Chip = ({ label, selected, onPress, color, icon }: {
  label: string; selected?: boolean; onPress: () => void; color?: string; icon?: IconName;
}) => {
  const c = useColors();
  const tint = color ?? c.primary;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(selected) }}
      onPress={onPress}
      style={[styles.chip, { borderColor: selected ? tint : c.border, backgroundColor: selected ? tint : c.surface }]}
    >
      {icon ? <Ionicons name={icon} size={15} color={selected ? '#fff' : c.muted} /> : null}
      <Text style={{ color: selected ? '#fff' : c.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </PressableScale>
  );
};

/**
 * A row of chips: scrolls sideways on phones, wraps on wide screens (a mouse cannot swipe).
 * It never shrinks, otherwise a long list below squeezes it and cuts the chips on the web.
 */
export const ChipRow = ({ children, wrap }: { children: React.ReactNode; wrap?: boolean }) => (wrap
  ? <View style={styles.chipWrap}>{children}</View>
  : (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chipLine}>
      {children}
    </ScrollView>
  ));

export const Badge = ({ label, color, background, icon }: { label: string; color: string; background?: string; icon?: IconName }) => (
  <View style={[styles.badge, { backgroundColor: background ?? `${color}1F` }]}>
    {icon ? <Ionicons name={icon} size={13} color={color} /> : null}
    <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{label}</Text>
  </View>
);

export const Price = ({ price, discount, size = 17 }: { price: unknown; discount?: unknown; size?: number }) => {
  const c = useColors();
  const final = effectivePriceOf(price, discount);
  return (
    <View style={styles.priceRow}>
      <Text style={{ color: c.text, fontSize: size, fontWeight: '800' }}>{formatMoney(final)}</Text>
      {Number(discount) > 0 ? (
        <Text style={{ color: c.muted, fontSize: size - 4, textDecorationLine: 'line-through' }}>{formatMoney(price)}</Text>
      ) : null}
    </View>
  );
};

export const Row = ({ label, value, strong, color }: { label: string; value: string; strong?: boolean; color?: string }) => (
  <View style={styles.row}>
    <Txt muted={!strong} weight={strong ? '700' : '400'} size={strong ? 16 : 14}>{label}</Txt>
    <Txt weight={strong ? '800' : '600'} size={strong ? 18 : 14} color={color} style={{ flexShrink: 1, textAlign: isRTL() ? 'left' : 'right' }}>{value}</Txt>
  </View>
);

export const Loader = ({ label }: { label?: string }) => {
  const c = useColors();
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={c.primary} />
      {label ? <Txt muted style={{ marginTop: 12 }}>{label}</Txt> : null}
    </View>
  );
};

export const Empty = ({ icon, title, text, action, onAction }: {
  icon: IconName; title: string; text?: string; action?: string; onAction?: () => void;
}) => {
  const c = useColors();
  return (
    <View style={styles.center}>
      <View style={[styles.emptyIcon, { backgroundColor: c.primarySoft }]}>
        <Ionicons name={icon} size={36} color={c.primary} />
      </View>
      <Txt size={18} weight="700" center>{title}</Txt>
      {text ? <Txt muted center style={{ marginTop: 6, maxWidth: 340 }}>{text}</Txt> : null}
      {action && onAction ? <Button title={action} onPress={onAction} style={{ marginTop: 18, alignSelf: 'center' }} /> : null}
    </View>
  );
};

export const Avatar = ({ uri, name, size = 44 }: { uri?: string; name?: string; size?: number }) => {
  const c = useColors();
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={[box, { backgroundColor: c.surfaceAlt }]} />;
  return (
    <View style={[box, styles.avatar, { backgroundColor: c.primarySoft }]}>
      <Text style={{ color: c.primary, fontWeight: '800', fontSize: size * 0.4 }}>{name ? name.charAt(0).toUpperCase() : <Ionicons name="person" size={size * 0.45} />}</Text>
    </View>
  );
};

/** A grey placeholder that pulses while the content is on its way. */
export const Skeleton = ({ style }: { style?: StyleProp<ViewStyle> }) => {
  const c = useColors();
  const [opacity] = useState(() => new Animated.Value(0.45));
  useEffect(() => {
    if (reducedMotion()) return;
    const native = Platform.OS !== 'web';
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: native }),
      Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: native }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);
  return <Animated.View style={[{ backgroundColor: c.dark ? c.surfaceAlt : '#E4E8EE', borderRadius: radius.sm, opacity }, style]} />;
};

/** Drops in from the top, below the status bar. */
const Toast = () => {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const toast = useAppStore((state) => state.toast);
  const [drop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    spring(drop, 1, 10).start();
  }, [drop]);
  if (!toast) return null;
  const color = toast.type === 'error' ? c.danger : c.success;
  return (
    <Animated.View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      style={[styles.toastWrap, { top: insets.top + 12, opacity: drop, transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }] }]}
    >
      <View style={[styles.toast, { backgroundColor: color }]}>
        <Ionicons name={toast.type === 'error' ? 'alert-circle' : 'checkmark-circle'} size={20} color="#fff" />
        <Text style={styles.toastText}>{toast.message}</Text>
        {toast.action ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={toast.action.label} onPress={toast.action.onPress} style={styles.toastAction} hitSlop={8}>
            <Text style={{ color, fontWeight: '800', fontSize: 13 }}>{toast.action.label}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </Animated.View>
  );
};

/** Renders the global toast and confirm dialog. Mounted once in the root layout. */
export const Overlays = () => {
  const c = useColors();
  const toast = useAppStore((state) => state.toast);
  const dialog = useAppStore((state) => state.dialog);
  return (
    <>
      {dialog ? (
        <Modal transparent animationType="fade" visible onRequestClose={closeDialog}>
          <View style={[styles.sheetRoot, { justifyContent: 'center', alignItems: 'center', backgroundColor: c.overlay, padding: 24 }]}>
            <View style={[styles.dialog, { backgroundColor: c.surface }]}>
              <Txt size={18} weight="800">{t(dialog.title)}</Txt>
              {dialog.message ? <Txt muted style={{ marginTop: 8 }}>{t(dialog.message)}</Txt> : null}
              <View style={styles.dialogActions}>
                <Button title={t(dialog.cancelText ?? 'Cancel')} variant="outline" onPress={closeDialog} style={{ flex: 1 }} />
                <Button
                  title={t(dialog.confirmText ?? 'Confirm')}
                  variant={dialog.danger ? 'danger' : 'primary'}
                  onPress={() => { closeDialog(); dialog.onConfirm(); }}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
      {toast ? <Toast key={toast.key} /> : null}
    </>
  );
};

/** Placeholder rows for a list that is on its way. */
export const SkeletonList = ({ count = 3, height = 96 }: { count?: number; height?: number }) => (
  <View style={{ gap: 12, paddingVertical: 6 }} accessibilityLabel="loading">
    {Array.from({ length: count }, (_, i) => <Skeleton key={i} style={{ height, borderRadius: radius.lg }} />)}
  </View>
);

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46,
    paddingHorizontal: 18, borderRadius: radius.md, borderWidth: 1,
  },
  buttonSmall: { minHeight: 34, paddingHorizontal: 12, borderRadius: radius.sm },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  iconBadge: {
    position: 'absolute', top: 0, end: 0, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    alignItems: 'center', justifyContent: 'center',
  },
  iconBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  inputBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12 },
  input: { flex: 1, minWidth: 0, height: 46, fontSize: 15 },
  multiline: { height: undefined, minHeight: 100, paddingVertical: 12, textAlignVertical: 'top' },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: 16 },
  chipScroll: { flexGrow: 0, flexShrink: 0 },
  chipLine: { gap: 8, paddingBottom: 12 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderRadius: radius.pill, paddingVertical: 3, paddingHorizontal: 9 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 5 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  sheetRoot: { flex: 1 },
  sheetWide: { alignSelf: 'center', width: 520, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  dialog: { width: '100%', maxWidth: 380, borderRadius: radius.lg, padding: 20 },
  dialogActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 1000, elevation: 1000 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 440, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 16 },
  toastAction: { backgroundColor: '#fff', borderRadius: radius.sm, paddingVertical: 5, paddingHorizontal: 10 },
  toastText: { color: '#fff', fontWeight: '600', flexShrink: 1 },
});
