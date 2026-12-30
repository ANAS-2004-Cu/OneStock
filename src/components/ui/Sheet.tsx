import React, { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '@/i18n';
import { useColors, useLayout } from '@/theme';
import { nativeDriver, spring } from './motion';
import { IconButton, Txt } from './index';

/**
 * Bottom sheet on phones (springs up, drag it down to close), centred dialog on wide screens.
 */
export const Sheet = ({ visible, onClose, title, children, footer }: {
  visible: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode;
}) => {
  const c = useColors();
  const { wide, height } = useLayout();
  const insets = useSafeAreaInsets();
  // Stays mounted while it slides away.
  const [mounted, setMounted] = useState(visible);
  const [offset] = useState(() => new Animated.Value(height));
  const [fade] = useState(() => new Animated.Value(0));
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    const timing = (toValue: number) => Animated.timing(fade, { toValue, duration: 180, useNativeDriver: nativeDriver });
    if (visible) {
      Animated.parallel([timing(1), spring(offset, 0, 4)]).start();
    } else {
      Animated.parallel([timing(0), Animated.timing(offset, { toValue: height, duration: 200, useNativeDriver: nativeDriver })])
        .start(({ finished }) => finished && setMounted(false));
    }
  }, [visible, mounted, height, offset, fade]);

  // Dragging the top of the sheet moves it; far or fast enough closes it.
  const [drag, setDrag] = useState(() => PanResponder.create({}));
  useEffect(() => {
    setDrag(PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => !wide && g.dy > 6 && g.dy > Math.abs(g.dx),
      onPanResponderMove: (_, g) => offset.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 120 || g.vy > 0.8) onClose();
        else spring(offset, 0).start();
      },
      onPanResponderTerminate: () => spring(offset, 0).start(),
    }));
  }, [wide, offset, onClose]);

  if (!mounted) return null;
  const motion = wide
    ? { opacity: fade, transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }
    : { transform: [{ translateY: offset }] };

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.root, { justifyContent: wide ? 'center' : 'flex-end' }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay, opacity: fade }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('Close')} />
        </Animated.View>
        <Animated.View style={[styles.sheet, { backgroundColor: c.bg, maxHeight: height * 0.9, paddingBottom: 18 + (wide ? 0 : insets.bottom) }, wide && styles.wide, motion]}>
          <View {...drag.panHandlers} style={!wide && styles.grip}>
            {wide ? null : <View style={[styles.handle, { backgroundColor: c.border }]} />}
            <View style={styles.header}>
              <Txt size={18} weight="800">{title}</Txt>
              <IconButton icon="close" label={t('Close')} onPress={onClose} />
            </View>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer ? <View style={{ paddingTop: 12 }}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  sheet: { paddingHorizontal: 18, paddingTop: 10, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  wide: { alignSelf: 'center', width: 520, paddingTop: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  // Lets a finger drag it without selecting text or scrolling the page behind.
  grip: Platform.OS === 'web' ? ({ userSelect: 'none', touchAction: 'none' } as object) : {},
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, marginBottom: 6 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
});
