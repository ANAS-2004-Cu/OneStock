import { router } from 'expo-router';
import React, { useState } from 'react';
import { updateUserData } from '@/services/firebase/users';
import { showToast, useAppStore } from '@/store/app';
import { useUserStore } from '@/store/user';
import { t } from '@/i18n';
import { CategoryGrid } from '@/components/shop/Categories';
import { Button, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { useLayout } from '@/theme';

export default function CategorySelection() {
  const { width, wide } = useLayout();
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
      footer={<Button title={t(selected.length ? 'Continue' : 'Skip')} busy={saving} onPress={save} />}
    >
      <Txt size={24} weight="800" style={{ marginTop: 24 }}>{t('What do you like?')}</Txt>
      <Txt muted style={{ marginBottom: 18 }}>{t('Pick some categories to personalise your home page.')}</Txt>
      <CategoryGrid
        items={categories}
        width={Math.min(width, 640) - (wide ? 48 : 32)}
        columns={wide ? 4 : 3}
        selected={selected}
        onPress={(name) => setSelected((list) => (list.includes(name) ? list.filter((n) => n !== name) : [...list, name]))}
      />
    </Screen>
  );
}

