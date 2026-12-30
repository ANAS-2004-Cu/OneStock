import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import React, { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { apiPost } from '@/services/server';
import { signOutUser } from '@/services/firebase/auth';
import { updateUserData } from '@/services/firebase/users';
import { auth } from '@/services/firebase/config';
import { showToast, useAppStore } from '@/store/app';
import { useUserStore } from '@/store/user';
import { Button, Card, Chip, Sheet, Txt } from '@/components/ui';
import { PasswordInput } from '@/components/layout/AuthScreen';
import { t } from '@/i18n';
import Screen, { LanguageButton } from '@/components/layout/Screen';
import { useColors } from '@/theme';

function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    const current = auth.currentUser;
    if (!current?.email || !password) return showToast('Enter your password', 'error');
    setBusy(true);
    try {
      await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, password));
    } catch {
      setBusy(false);
      return showToast('Wrong password', 'error');
    }
    try {
      await current.getIdToken(true);
      await apiPost('/users/delete', {});
      await signOutUser();
      await AsyncStorage.removeItem('LoginID');
      useUserStore.getState().logout();
      showToast('Your account was deleted');
      router.replace('/Home');
    } catch (error: any) {
      showToast(error?.message || 'Could not delete the account', 'error');
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="danger" icon="trash-outline" title={t('Delete my account')} onPress={() => setOpen(true)} style={{ marginTop: 20 }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('Delete my account')} footer={<Button variant="danger" title={t('Delete for good')} busy={busy} onPress={remove} />}>
        <Txt muted style={{ marginBottom: 12 }}>{t('Your profile, addresses, wishlist and reviews are removed. This cannot be undone.')}</Txt>
        <PasswordInput label={t('Password')} value={password} onChangeText={setPassword} />
      </Sheet>
    </>
  );
}

export default function Settings() {
  const c = useColors();
  const darkMode = useAppStore((state) => state.darkMode);
  const setDarkMode = useAppStore((state) => state.setDarkMode);
  const categories = useAppStore((state) => state.store.categories);
  const user = useUserStore((state) => state.user);
  const [selected, setSelected] = useState<string[]>(() => user?.preferredCategories ?? []);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!user?.uid) return;
    setSaving(true);
    const response = await updateUserData(user.uid, { preferredCategories: selected });
    setSaving(false);
    if (!response.success) return showToast(response.error || 'Failed to save', 'error');
    useUserStore.getState().setUser({ ...user, preferredCategories: selected });
    showToast('Saved');
  };

  const toggle = (name: string) => setSelected((list) => (list.includes(name) ? list.filter((n) => n !== name) : [...list, name]));

  return (
    <Screen title={t('Settings')} back width={640}>
      <Card style={styles.row}>
        <View style={{ flex: 1 }}>
          <Txt weight="700" size={15}>{t('Dark mode')}</Txt>
          <Txt muted size={13}>{t('Easier on the eyes at night')}</Txt>
        </View>
        <Switch value={darkMode} onValueChange={setDarkMode} trackColor={{ true: c.primary, false: c.border }} />
      </Card>

      <Card style={[styles.row, { marginTop: 14 }]}>
        <Txt weight="700" size={15} style={{ flex: 1 }}>{t('Language')}</Txt>
        <LanguageButton />
      </Card>

      <Card style={{ marginTop: 14 }}>
        <Txt weight="700" size={15}>{t('Favorite categories')}</Txt>
        <Txt muted size={13} style={{ marginBottom: 12 }}>{t('Used to pick products for your home page.')}</Txt>
        {user ? (
          <>
            <View style={styles.wrap}>
              {categories.map((cat) => <Chip key={cat.name} label={cat.name} selected={selected.includes(cat.name)} onPress={() => toggle(cat.name)} />)}
            </View>
            <Button title={t('Save')} busy={saving} onPress={save} style={{ marginTop: 14 }} />
          </>
        ) : <Button variant="soft" title={t('Sign in to choose')} onPress={() => router.push('/Login')} />}
      </Card>

      {user && !user.isAdmin ? <DeleteAccount /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
