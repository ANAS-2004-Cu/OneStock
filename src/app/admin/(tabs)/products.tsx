import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { deleteProduct, listProducts } from '@/services/admin';
import { askConfirm, showToast } from '@/store/app';
import { effectivePriceOf, formatMoney, stockOf } from '@/utils/shop';
import { Badge, Button, Card, Empty, IconButton, Input, SkeletonList, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { useDebounced } from '@/hooks/useDebounced';
import { usePaged } from '@/hooks/usePaged';
import { radius, useColors } from '@/theme';

export default function AdminProducts() {
  const c = useColors();
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim().toLowerCase());
  const { items: products, setItems, loading, reload, hasMore, more } = usePaged(term, (cursor) => listProducts(term, cursor));

  const remove = (id: string, name: string) =>
    askConfirm({
      title: 'Delete product',
      message: `Delete "${name}"? This cannot be undone.`,
      confirmText: 'Delete',
      danger: true,
      onConfirm: async () => {
        setItems((list) => list.filter((p) => p.id !== id));
        try {
          await deleteProduct(id);
          showToast('Product deleted');
        } catch (error: any) {
          showToast(error?.message || 'Failed to delete', 'error');
        }
        reload();
      },
    });

  return (
    <Screen title="Products" nav={false} width={1000} onRefresh={reload} right={<Button small icon="add" title="Add product" onPress={() => router.push('/admin/product-form')} />} top={<Input icon="search" placeholder="Search by name or category" value={search} onChangeText={setSearch} containerStyle={{ marginBottom: 10 }} />}>
      {loading && !products.length ? <SkeletonList count={4} /> : products.length === 0 ? <Empty icon="pricetags-outline" title="No products found" /> : products.map((item) => {
        const stock = stockOf(item.stockQuantity);
        return (
          <Card key={item.id} style={styles.row}>
            <TouchableOpacity style={styles.main} onPress={() => router.push({ pathname: '/admin/product-form', params: { id: item.id } })}>
              <View style={styles.thumb}>
                {item.image ? <Image source={{ uri: item.image }} style={styles.image} resizeMode="contain" /> : <Ionicons name="image-outline" size={26} color="#B4BECB" />}
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Txt weight="700" lines={2}>{item.name}</Txt>
                <Txt muted size={12}>{item.category}</Txt>
                <View style={styles.meta}>
                  <Txt weight="800">{formatMoney(effectivePriceOf(item.price, item.discount))}</Txt>
                  <Badge label={`Stock ${stock}`} color={stock <= 5 ? c.danger : c.success} />
                </View>
              </View>
            </TouchableOpacity>
            <IconButton icon="trash-outline" color={c.danger} label={`Delete ${item.name}`} onPress={() => remove(item.id, item.name)} />
          </Card>
        );
      })}
      {hasMore ? <Button variant="ghost" title="Load more" busy={loading} onPress={more} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, marginBottom: 10 },
  main: { flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 68, height: 68, borderRadius: radius.md, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', padding: 4 },
  image: { width: '100%', height: '100%' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
});
