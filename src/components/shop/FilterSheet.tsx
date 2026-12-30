import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '@/i18n';
import { Button, Chip, Input, Sheet, Txt } from '@/components/ui';

export const SORTS = [
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name_asc', label: 'Name: A to Z' },
  { value: 'name_desc', label: 'Name: Z to A' },
] as const;

export interface Filters {
  type: 'TopSelling' | 'NewArrival' | null;
  category: string | null;
  sort: (typeof SORTS)[number]['value'] | null;
  min: number | null;
  max: number | null;
}

export const noFilters: Filters = { type: null, category: null, sort: null, min: null, max: null };

const toNumber = (text: string) => (text.trim() === '' || Number.isNaN(Number(text)) ? null : Math.max(0, Number(text)));

const FilterSheet = ({ visible, onClose, filters, categories, onApply }: {
  visible: boolean; onClose: () => void; filters: Filters; categories: string[]; onApply: (filters: Filters) => void;
}) => {
  const [draft, setDraft] = useState(filters);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');

  useEffect(() => {
    if (!visible) return;
    setDraft(filters);
    setMin(filters.min?.toString() ?? '');
    setMax(filters.max?.toString() ?? '');
  }, [visible, filters]);

  const apply = () => {
    const next = { ...draft, min: toNumber(min), max: toNumber(max) };
    // Curated collections are fixed lists, so category and price do not apply to them.
    if (next.type) Object.assign(next, { category: null, min: null, max: null });
    onApply(next);
    onClose();
  };

  const toggle = <K extends 'type' | 'category' | 'sort'>(key: K, value: Filters[K]) =>
    setDraft((d) => ({ ...d, [key]: d[key] === value ? null : value }));

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('Filters')}
      footer={(
        <View style={styles.actions}>
          <Button variant="outline" title={t('Clear')} onPress={() => { setDraft(noFilters); setMin(''); setMax(''); }} style={{ flex: 1 }} />
          <Button title={t('Show results')} onPress={apply} style={{ flex: 2 }} />
        </View>
      )}
    >
      <Txt weight="700" style={styles.label}>{t('Sort by')}</Txt>
      <View style={styles.wrap}>
        {SORTS.map((sort) => <Chip key={sort.value} label={t(sort.label)} selected={draft.sort === sort.value} onPress={() => toggle('sort', sort.value)} />)}
      </View>
      <Txt weight="700" style={styles.label}>{t('Collection')}</Txt>
      <View style={styles.wrap}>
        <Chip label={t('Top selling')} selected={draft.type === 'TopSelling'} onPress={() => toggle('type', 'TopSelling')} />
        <Chip label={t('New arrivals')} selected={draft.type === 'NewArrival'} onPress={() => toggle('type', 'NewArrival')} />
      </View>
      {!draft.type && (
        <>
          <Txt weight="700" style={styles.label}>{t('Category')}</Txt>
          <View style={styles.wrap}>
            {categories.map((name) => <Chip key={name} label={name} selected={draft.category === name} onPress={() => toggle('category', name)} />)}
          </View>
          <Txt weight="700" style={styles.label}>{t('Price (EGP)')}</Txt>
          <View style={styles.actions}>
            <Input placeholder={t('Min')} value={min} onChangeText={setMin} keyboardType="numeric" containerStyle={{ flex: 1 }} />
            <Input placeholder={t('Max')} value={max} onChangeText={setMax} keyboardType="numeric" containerStyle={{ flex: 1 }} />
          </View>
        </>
      )}
    </Sheet>
  );
};

export default FilterSheet;

const styles = StyleSheet.create({
  label: { marginTop: 10, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  actions: { flexDirection: 'row', gap: 10 },
});
