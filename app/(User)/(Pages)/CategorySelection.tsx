import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { updateUserData } from '../../../Backend/Firebase/DBAPI';
import { showToast, useAppStore } from '../../../Backend/Zustand/AppStore';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { Button, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { radius, useColors } from '../../../Theme/theme';

export default function CategorySelection() {
  const c = useColors();
  const categories = useAppStore((state) => state.store.categories);
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const user = useUserStore.getState().user;
    if (selected.length && user?.uid) {
      setSaving(true);
      const result = await updateUserData(user.uid, { preferredCategories: selected });
      if (result.success) useUserStore.getState().setUser({ ...user, preferredCategories: selected });
      else showToast('Could not save your choice', 'error');
    }
    router.replace('/Home');
  };

  return (
    <Screen
      nav={false}
      width={640}
      footer={<Button title={selected.length ? 'Continue' : 'Skip'} busy={saving} onPress={save} />}
    >
      <Txt size={24} weight="800" style={{ marginTop: 24 }}>What do you like?</Txt>
      <Txt muted style={{ marginBottom: 18 }}>Pick some categories to personalise your home page.</Txt>
      <View style={styles.grid}>
        {categories.map((category) => {
          const active = selected.includes(category.name);
          return (
            <TouchableOpacity
              key={category.name}
              accessibilityState={{ selected: active }}
              onPress={() => setSelected((list) => (active ? list.filter((n) => n !== category.name) : [...list, category.name]))}
              style={[styles.card, { backgroundColor: active ? c.primarySoft : c.surface, borderColor: active ? c.primary : c.border }]}
            >
              {category.image ? <Image source={{ uri: category.image }} style={styles.image} />
                : <Ionicons name="pricetag-outline" size={40} color={c.primary} />}
              <Txt weight="700">{category.name}</Txt>
              {active ? <Ionicons name="checkmark-circle" size={22} color={c.primary} style={styles.check} /> : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, flexBasis: '30%', minWidth: 100, alignItems: 'center', gap: 8, borderWidth: 2, borderRadius: radius.lg, padding: 14 },
  image: { width: 64, height: 64, borderRadius: 32 },
  check: { position: 'absolute', top: 8, right: 8 },
});
