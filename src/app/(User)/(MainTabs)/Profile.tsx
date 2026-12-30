import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { signOutUser } from '@/services/firebase/auth';
import { showToast, useAppStore } from '@/store/app';
import { useUserStore } from '@/store/user';
import { Avatar, Button, Card, IconName, Txt } from '@/components/ui';
import { isRTL, t } from '@/i18n';
import Screen, { LanguageButton } from '@/components/layout/Screen';
import { useColors } from '@/theme';

export default function Profile() {
  const c = useColors();
  const user = useUserStore((state) => state.user);
  const darkMode = useAppStore((state) => state.darkMode);
  const setDarkMode = useAppStore((state) => state.setDarkMode);

  const signOut = async () => {
    const result: any = await signOutUser();
    if (!result.success) return showToast(result.error || 'Failed to sign out', 'error');
    useUserStore.getState().logout();
    await AsyncStorage.removeItem('LoginID');
    showToast('Signed out');
    router.replace('/Home');
  };

  const rows: { label: string; icon: IconName; href: any; guest?: boolean }[] = [
    ...(user?.isAdmin ? [{ label: 'Admin panel', icon: 'speedometer-outline' as IconName, href: '/admin' }] : []),
    { label: 'My orders', icon: 'receipt-outline', href: '/Orders' },
    { label: 'Cart', icon: 'cart-outline', href: '/Cart', guest: true },
    { label: 'Categories', icon: 'grid-outline', href: '/Categories', guest: true },
    { label: 'My coupons', icon: 'pricetag-outline', href: '/Coupons' },
    { label: 'Wishlist', icon: 'heart-outline', href: '/Wishlist' },
    { label: 'Addresses', icon: 'location-outline', href: '/Address' },
    { label: 'Help and support', icon: 'help-circle-outline', href: '/Help', guest: true },
    { label: 'Settings', icon: 'settings-outline', href: '/Settings', guest: true },
  ];

  return (
    <Screen title={t('Account')} width={640}>
      <Card style={styles.head}>
        <Avatar uri={user?.image} name={user?.username} size={64} />
        <View style={{ flex: 1 }}>
          <Txt size={18} weight="800" lines={1}>{user?.username ?? t('Guest')}</Txt>
          <Txt muted lines={user?.email ? 1 : 2}>{user?.email ?? t('Sign in to see your orders and wishlist')}</Txt>
          {user?.phone ? <Txt muted>{user.phone}</Txt> : null}
        </View>
        <Button small variant="soft" title={t(user ? 'Edit' : 'Sign in')} onPress={() => router.push(user ? '/EditProfile' : '/Login')} />
      </Card>

      <Card style={styles.menu}>
        {rows.filter((row) => user || row.guest).map((row, index) => (
          <TouchableOpacity
            key={row.label}
            style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}
            onPress={() => router.push(row.href)}
          >
            <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
              <Ionicons name={row.icon} size={19} color={c.primary} />
            </View>
            <Txt weight="600" size={15} style={{ flex: 1 }}>{t(row.label)}</Txt>
            <Ionicons name={isRTL() ? 'chevron-back' : 'chevron-forward'} size={18} color={c.muted} />
          </TouchableOpacity>
        ))}
        <View style={[styles.row, { borderTopWidth: 1, borderTopColor: c.border }]}>
          <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
            <Ionicons name="moon-outline" size={19} color={c.primary} />
          </View>
          <Txt weight="600" size={15} style={{ flex: 1 }}>{t('Dark mode')}</Txt>
          <Switch value={darkMode} onValueChange={setDarkMode} trackColor={{ true: c.primary, false: c.border }} />
        </View>
        <View style={[styles.row, { borderTopWidth: 1, borderTopColor: c.border }]}>
          <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
            <Ionicons name="language-outline" size={19} color={c.primary} />
          </View>
          <Txt weight="600" size={15} style={{ flex: 1 }}>{t('Language')}</Txt>
          <LanguageButton />
        </View>
      </Card>

      {user ? <Button variant="danger" icon="log-out-outline" title={t('Sign out')} onPress={signOut} style={{ marginTop: 16 }} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  menu: { marginTop: 16, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
