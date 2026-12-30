import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { getAdminProduct, getStoreConfig, saveProduct } from '@/services/admin';
import { uploadImage } from '@/services/images';
import { effectivePriceOf, formatMoney, parseCategories } from '@/utils/shop';
import { useUserStore } from '@/store/user';
import { showToast } from '@/store/app';
import { Button, Card, Chip, IconButton, Input, SkeletonList, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { radius, useColors } from '@/theme';

const emptyForm = { name: '', description: '', category: '', image: '', price: '', discount: '0', stock: '', perOrder: '', sizes: '', colors: '' };

/** "S, M, L" (Arabic commas too) as a list without repeats. */
const toList = (text: string) => [...new Set(text.split(/[,،]/).map((v) => v.trim()).filter(Boolean))];

export default function ProductForm() {
  const c = useColors();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const email = useUserStore((state) => state.user?.email ?? '');
  const [form, setForm] = useState(emptyForm);
  const [categories, setCategories] = useState<string[]>([]);
  const [extras, setExtras] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof emptyForm) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    (async () => {
      try {
        const [config, product] = await Promise.all([getStoreConfig(), id ? getAdminProduct(id) : null]);
        setCategories(parseCategories(config.settings.AvilableCategory).map((c) => c.name));
        if (product) {
          setForm({
            name: product.name ?? '',
            description: product.description ?? '',
            category: product.category ?? '',
            image: product.image ?? '',
            price: String(product.price ?? ''),
            discount: String(product.discount ?? 0),
            stock: String(product.stockQuantity ?? ''),
            perOrder: String(product.AvilableQuantityBerOeder ?? ''),
            sizes: (product.sizes ?? []).join(', '),
            colors: (product.colors ?? []).join(', '),
          });
          setExtras(Array.isArray(product.images) ? product.images.map(String) : []);
        }
      } catch (error: any) {
        showToast(error?.message || 'Failed to load', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled) return;
    setUploading(true);
    try {
      set('image')(await uploadImage(result.assets[0].uri));
    } catch (error: any) {
      showToast(error?.message || 'Image upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const addPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: true, selectionLimit: 6 });
    if (result.canceled) return;
    setAdding(true);
    try {
      for (const asset of result.assets) {
        const url = await uploadImage(asset.uri);
        setExtras((list) => [...list, url]);
      }
    } catch (error: any) {
      showToast(error?.message || 'Image upload failed', 'error');
    } finally {
      setAdding(false);
    }
  };

  const save = async () => {
    const price = Number(form.price);
    const discount = Number(form.discount || 0);
    const stock = Number(form.stock);
    const perOrder = Number(form.perOrder || 0);

    if (!form.name.trim() || !form.category.trim()) return showToast('Name and category are required', 'error');
    if (!(price > 0)) return showToast('Price must be greater than 0', 'error');
    if (!(discount >= 0 && discount < 100)) return showToast('Discount must be between 0 and 99', 'error');
    if (form.stock.trim() === '' || !Number.isInteger(stock) || stock < 0) return showToast('Stock must be a whole number', 'error');
    if (!Number.isInteger(perOrder) || perOrder < 0) return showToast('Max per order must be a whole number', 'error');

    setSaving(true);
    try {
      await saveProduct(id ?? null, {
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        image: form.image.trim(),
        price,
        discount,
        stockQuantity: stock,
        AvilableQuantityBerOeder: perOrder,
        images: extras,
        sizes: toList(form.sizes),
        colors: toList(form.colors),
      }, email);
      showToast('Saved');
      if (router.canGoBack()) router.back();
      else router.replace('/admin/products');
    } catch (error: any) {
      showToast(error?.message || 'Failed to save', 'error');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen title={id ? 'Edit product' : 'Add product'} back nav={false} width={640}>
        {loading ? <SkeletonList count={4} /> : (
          <>
            <Card style={styles.card}>
              {form.image ? <Image source={{ uri: form.image }} style={styles.preview} resizeMode="contain" /> : null}
              <Button title="Upload image" icon="image-outline" variant="soft" busy={uploading} onPress={pickImage} style={{ marginBottom: 12 }} />
              <Input label="Image URL" value={form.image} onChangeText={set('image')} autoCapitalize="none" />
              <Txt size={13} weight="600" muted style={{ marginBottom: 6 }}>More photos ({extras.length})</Txt>
              <View style={[styles.wrap, { marginBottom: 14 }]}>
                {extras.map((uri, index) => (
                  <View key={`${uri}-${index}`}>
                    <Image source={{ uri }} style={styles.extra} resizeMode="contain" />
                    <IconButton filled icon="close" size={14} label={`Remove photo ${index + 1}`} onPress={() => setExtras((list) => list.filter((_, i) => i !== index))} style={styles.remove} />
                  </View>
                ))}
                <Button small variant="outline" icon="add" title="Add photos" busy={adding} onPress={addPhotos} />
              </View>
              <Input label="Name" value={form.name} onChangeText={set('name')} />
              <Input label="Category" value={form.category} onChangeText={set('category')} />
              <View style={styles.wrap}>
                {categories.map((name) => <Chip key={name} label={name} selected={form.category === name} onPress={() => set('category')(name)} />)}
              </View>
            </Card>
            <Card style={styles.card}>
              <View style={styles.pair}>
                <Input label="Price (EGP)" value={form.price} onChangeText={set('price')} keyboardType="numeric" containerStyle={{ flex: 1 }} />
                <Input label="Discount %" value={form.discount} onChangeText={set('discount')} keyboardType="numeric" containerStyle={{ flex: 1 }} />
              </View>
              <Txt weight="800" color={c.primary} style={{ marginBottom: 12 }}>Final price: {formatMoney(effectivePriceOf(form.price, form.discount))}</Txt>
              <View style={styles.pair}>
                <Input label="Stock quantity" value={form.stock} onChangeText={set('stock')} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
                <Input label="Max per order" placeholder="0 = no limit" value={form.perOrder} onChangeText={set('perOrder')} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
              </View>
              <Input label="Sizes (optional)" placeholder="S, M, L, XL" value={form.sizes} onChangeText={set('sizes')} />
              <Input label="Colors (optional)" placeholder="Black, White" value={form.colors} onChangeText={set('colors')} />
              <Input label="Description" placeholder="One 'Label: value' per line" value={form.description} onChangeText={set('description')} multiline containerStyle={{ marginBottom: 0 }} />
            </Card>
            <Button title={id ? 'Save changes' : 'Add product'} icon="checkmark" busy={saving} onPress={save} />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  preview: { width: '100%', height: 200, marginBottom: 10, borderRadius: radius.md, backgroundColor: '#fff' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  extra: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: '#fff' },
  remove: { position: 'absolute', top: -8, right: -8, width: 26, height: 26, borderRadius: 13 },
  pair: { flexDirection: 'row', gap: 10 },
});
