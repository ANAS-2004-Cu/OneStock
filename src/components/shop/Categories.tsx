import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { t } from '@/i18n';
import { Txt } from '@/components/ui';
import { radius, useColors } from '@/theme';
import { Category } from '@/utils/shop';

/** The photo of a category, or a symbol when it has none. */
const Picture = ({ uri, icon = 'pricetag-outline', size }: { uri?: string; icon?: 'pricetag-outline' | 'grid-outline'; size: number }) => {
  const c = useColors();
  return uri ? <Image source={{ uri }} style={styles.fill} resizeMode="cover" />
    : <Ionicons name={icon} size={size} color={c.primary} />;
};

/** Square tiles with the name underneath. `onAll` adds a last tile that opens every category. */
export const CategoryGrid = ({ items, columns, width, selected, onPress, onAll }: {
  items: Category[];
  columns: number;
  /** Width the grid may take. */
  width: number;
  selected?: string[];
  onPress: (name: string) => void;
  onAll?: () => void;
}) => {
  const c = useColors();
  const gap = 12;
  const size = Math.floor((width - gap * (columns - 1)) / columns);
  const tile = (key: string, label: string, uri: string | undefined, press: () => void, active: boolean, all?: boolean) => (
    <TouchableOpacity key={key} onPress={press} style={{ width: size, gap: 6 }} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }}>
      <View style={[styles.tile, { height: size, backgroundColor: c.primarySoft, borderColor: active ? c.primary : c.border, borderWidth: active ? 3 : 1 }]}>
        <Picture uri={uri} icon={all ? 'grid-outline' : undefined} size={Math.round(size * 0.35)} />
        {active ? <Ionicons name="checkmark-circle" size={22} color={c.primary} style={styles.check} /> : null}
      </View>
      <Txt size={12} weight="700" center lines={1}>{label}</Txt>
    </TouchableOpacity>
  );
  return (
    <View style={[styles.grid, { gap }]}>
      {items.map((category) => tile(category.name, category.name, category.image, () => onPress(category.name), Boolean(selected?.includes(category.name))))}
      {onAll ? tile('__all', t('All'), undefined, onAll, false, true) : null}
    </View>
  );
};

/** Categories of the product list: a rail of photos on phones, a side menu on wide screens. */
export const CategoryMenu = ({ items, selected, onSelect, vertical }: {
  items: Category[]; selected: string | null; onSelect: (name: string | null) => void; vertical?: boolean;
}) => {
  const c = useColors();
  const all = [{ name: '', image: '' }, ...items];
  return (
    <ScrollView
      horizontal={!vertical}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      style={vertical ? styles.side : styles.rail}
      contentContainerStyle={vertical ? { gap: 4, paddingBottom: 24 } : { gap: 10, paddingBottom: 10 }}
    >
      {all.map((category) => {
        const active = (selected ?? '') === category.name;
        const label = category.name || t('All');
        return (
          <TouchableOpacity
            key={label}
            onPress={() => onSelect(category.name || null)}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: active }}
            style={vertical ? [styles.row, active && { backgroundColor: c.primarySoft }] : styles.item}
          >
            <View style={[vertical ? styles.small : styles.thumb, { backgroundColor: c.primarySoft, borderColor: active ? c.primary : c.border, borderWidth: active ? 2 : 1 }]}>
              <Picture uri={category.image} icon={category.name ? undefined : 'grid-outline'} size={vertical ? 18 : 24} />
            </View>
            <Txt size={vertical ? 14 : 12} weight={active ? '800' : '600'} color={active ? c.primary : c.text} lines={1} center={!vertical} style={vertical && { flex: 1 }}>{label}</Txt>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { borderRadius: radius.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  fill: { width: '100%', height: '100%' },
  check: { position: 'absolute', top: 6, end: 6 },
  rail: { flexGrow: 0, flexShrink: 0 },
  item: { width: 68, alignItems: 'center', gap: 4 },
  thumb: { width: 60, height: 60, borderRadius: radius.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  side: { width: 210, flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 6, borderRadius: radius.md },
  small: { width: 40, height: 40, borderRadius: radius.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
