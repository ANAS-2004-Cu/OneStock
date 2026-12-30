import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import React, { useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUserStore } from '@/store/user';
import { MAX_WIDTH, useColors, useLayout } from '@/theme';
import SearchBox from '@/components/shop/SearchBox';
import { Button, IconButton, Txt } from '@/components/ui';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/Home'));

export const Logo = ({ size = 36 }: { size?: number }) => {
  const c = useColors();
  return (
    <View style={styles.logo}>
      <Image source={require('../../../assets/images/logo-mark.png')} style={{ width: size * 1.55, height: size }} resizeMode="contain" />
      <Text style={{ fontSize: size * 0.6, fontWeight: '800', color: c.text }}>
        One<Text style={{ color: c.accent }}>Stock</Text>
      </Text>
    </View>
  );
};

/** Header of the shop on wide screens; phones use the bottom tabs instead. */
const TopNav = () => {
  const c = useColors();
  const path = usePathname();
  const user = useUserStore((state) => state.user);
  const links = [
    { label: 'Home', href: '/Home' as const },
    { label: 'Products', href: '/Products' as const },
    { label: 'Support', href: '/ChatBot' as const },
  ];
  const cartCount = user?.Cart?.length ?? 0;
  return (
    <View style={[styles.topNav, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
      <View style={styles.topNavInner}>
        <TouchableOpacity onPress={() => router.push('/Home')} accessibilityLabel="OneStock home">
          <Logo size={32} />
        </TouchableOpacity>
        <View style={styles.links}>
          {links.map((link) => (
            <TouchableOpacity key={link.href} onPress={() => router.push(link.href)} accessibilityRole="link">
              <Txt weight="700" color={path === link.href ? c.primary : c.muted}>{link.label}</Txt>
            </TouchableOpacity>
          ))}
        </View>
        <SearchBox style={styles.search} />
        {user ? (
          <>
            <IconButton icon="heart-outline" label="Wishlist" onPress={() => router.push('/Wishlist')} />
            <IconButton icon="cart-outline" label="Cart" badge={cartCount} onPress={() => router.push('/Cart')} />
            <IconButton icon="person-circle-outline" size={24} label="Account" onPress={() => router.push('/Profile')} />
          </>
        ) : (
          <>
            <IconButton icon="settings-outline" label="Settings" onPress={() => router.push('/Settings')} />
            <Button small title="Sign in" onPress={() => router.push('/Login')} />
          </>
        )}
      </View>
    </View>
  );
};

interface ScreenProps {
  children: React.ReactNode;
  /** Shows a page title with a back button. */
  title?: string;
  back?: boolean;
  right?: React.ReactNode;
  /** Content width limit on wide screens. */
  width?: number;
  scroll?: boolean;
  nav?: boolean;
  padded?: boolean;
  onRefresh?: () => Promise<unknown>;
  footer?: React.ReactNode;
  /** Stays in place above the scrolling content (the search). The title stays with it. */
  top?: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}

const Screen = ({ children, title, back, right, width = MAX_WIDTH, scroll = true, nav = true, padded = true, onRefresh, footer, top, contentStyle }: ScreenProps) => {
  const c = useColors();
  const { wide } = useLayout();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const showNav = nav && wide;

  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh?.();
    } finally {
      setRefreshing(false);
    }
  };

  const header = title ? (
    <View style={styles.header}>
      {back ? (
        <TouchableOpacity onPress={goBack} accessibilityLabel="Back" style={[styles.back, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Ionicons name="arrow-back" size={20} color={c.text} />
        </TouchableOpacity>
      ) : null}
      <Txt size={wide ? 26 : 22} weight="800" lines={1} style={{ flex: 1 }}>{title}</Txt>
      {right}
    </View>
  ) : null;

  const body = (
    <View style={[styles.body, { maxWidth: width }, padded && { paddingHorizontal: wide ? 24 : 16 }, !scroll && { flex: 1 }, contentStyle]}>
      {top ? null : header}
      {children}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: showNav ? 0 : insets.top }}>
      {showNav ? <TopNav /> : null}
      {top ? (
        <View style={[styles.top, { backgroundColor: c.bg, borderBottomColor: c.border }]}>
          <View style={[styles.body, { maxWidth: width, paddingHorizontal: wide ? 24 : 16 }]}>
            {header}
            {top}
          </View>
        </View>
      ) : null}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} /> : undefined}
        >
          {body}
        </ScrollView>
      ) : body}
      {footer ? (
        <View style={{ backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border }}>
          <View style={[styles.footer, { maxWidth: width }]}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
};

export default Screen;

const styles = StyleSheet.create({
  logo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  top: { borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 20 },
  topNav: { borderBottomWidth: 1, zIndex: 20 },
  topNavInner: { flexDirection: 'row', alignItems: 'center', gap: 16, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 24, height: 68 },
  links: { flexDirection: 'row', gap: 20, marginLeft: 8 },
  search: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  body: { width: '100%', alignSelf: 'center' },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  footer: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 12 },
});
