import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Image, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { deleteProduct, listProducts } from '../../../Backend/Firebase/AdminAPI';
import { effectivePriceOf, formatMoney, stockOf } from '../../../Backend/utils/shop';
import { Button, Card, confirmAction, Empty, Field, screen, useAdminTheme, useLoader, useToast } from '../../../Components/AdminComponents/ui';
import MiniAlert from '../../../Components/GeneralComponents/MiniAlert';

export default function AdminProducts() {
  const theme = useAdminTheme();
  const router = useRouter();
  const { toast, show, hide } = useToast();
  const [search, setSearch] = useState('');
  const { data, loading, reload } = useLoader(listProducts, (message) => show(message, 'error'));

  const keyword = search.trim().toLowerCase();
  const products = (data ?? []).filter((p) => `${p.name} ${p.category}`.toLowerCase().includes(keyword));

  const remove = (id: string, name: string) =>
    confirmAction('Delete product', `Delete "${name}"? This cannot be undone.`, async () => {
      try {
        await deleteProduct(id);
        show('Product deleted');
        reload();
      } catch (error: any) {
        show(error?.message || 'Failed to delete', 'error');
      }
    });

  return (
    <View style={[screen.root, { backgroundColor: theme.background }]}>
      {toast && <MiniAlert message={toast.message} type={toast.type} onHide={hide} />}
      <Text style={[screen.title, { color: theme.text }]}>Products</Text>
      <View style={{ paddingHorizontal: 16 }}>
        <Field theme={theme} label="Search" value={search} onChangeText={setSearch} placeholder="Name or category" />
        <Button theme={theme} title="Add product" icon="add" onPress={() => router.push('/admin/product-form')} />
      </View>
      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        contentContainerStyle={screen.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={loading ? null : <Empty theme={theme} text="No products found" />}
        renderItem={({ item }) => (
          <Card theme={theme}>
            <TouchableOpacity style={screen.row} onPress={() => router.push({ pathname: '/admin/product-form', params: { id: item.id } })}>
              {item.image ? <Image source={{ uri: item.image }} style={{ width: 60, height: 60, borderRadius: 8 }} /> : <Ionicons name="image-outline" size={40} color={theme.muted} />}
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontWeight: '700' }} numberOfLines={2}>{item.name}</Text>
                <Text style={{ color: theme.muted, fontSize: 12 }}>{item.category} · Stock: {stockOf(item.stockQuantity)}</Text>
                <Text style={{ color: theme.accent, fontWeight: '700' }}>{formatMoney(effectivePriceOf(item.price, item.discount))}</Text>
              </View>
              <TouchableOpacity onPress={() => remove(item.id, item.name)} hitSlop={10} accessibilityLabel={`Delete ${item.name}`}>
                <Ionicons name="trash-outline" size={22} color={theme.danger} />
              </TouchableOpacity>
            </TouchableOpacity>
          </Card>
        )}
      />
    </View>
  );
}
