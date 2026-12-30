import { router } from 'expo-router';
import React from 'react';
import { t } from '@/i18n';
import { useAppStore } from '@/store/app';
import { CategoryGrid } from '@/components/shop/Categories';
import { Empty } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { useLayout } from '@/theme';

export default function Categories() {
  const { width, wide } = useLayout();
  const categories = useAppStore((state) => state.store.categories);
  const available = Math.min(width, 900) - (wide ? 48 : 32);

  return (
    <Screen title={t('Categories')} back width={900}>
      {categories.length === 0 ? <Empty icon="grid-outline" title={t('No products found')} /> : (
        <CategoryGrid
          items={categories}
          width={available}
          columns={wide ? 5 : width > 500 ? 3 : 2}
          onPress={(category) => router.push({ pathname: '/Products', params: { category } })}
        />
      )}
    </Screen>
  );
}
