import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { updateUserData } from '../../../Backend/Firebase/DBAPI';
import { showToast, useAppStore } from '../../../Backend/Zustand/AppStore';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { Button, Card, Chip, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { useColors } from '../../../Theme/theme';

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
    <Screen title="Settings" back width={640}>
      <Card style={styles.row}>
        <View style={{ flex: 1 }}>
          <Txt weight="700" size={15}>Dark mode</Txt>
          <Txt muted size={13}>Easier on the eyes at night</Txt>
        </View>
        <Switch value={darkMode} onValueChange={setDarkMode} trackColor={{ true: c.primary, false: c.border }} />
      </Card>

      <Card style={{ marginTop: 14 }}>
        <Txt weight="700" size={15}>Favorite categories</Txt>
        <Txt muted size={13} style={{ marginBottom: 12 }}>Used to pick products for your home page.</Txt>
        {user ? (
          <>
            <View style={styles.wrap}>
              {categories.map((cat) => <Chip key={cat.name} label={cat.name} selected={selected.includes(cat.name)} onPress={() => toggle(cat.name)} />)}
            </View>
            <Button title="Save" busy={saving} onPress={save} style={{ marginTop: 14 }} />
          </>
        ) : <Button variant="soft" title="Sign in to choose" onPress={() => router.push('/Login')} />}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
