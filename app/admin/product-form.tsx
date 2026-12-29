import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { getAdminProduct, getStoreConfig, saveProduct } from '../../Backend/Firebase/AdminAPI';
import { uploadImage } from '../../Backend/imageUpload';
import { effectivePriceOf, formatMoney, parseCategories } from '../../Backend/utils/shop';
import { useUserStore } from '../../Backend/Zustand/UserStore';
import { Button, Chip, Field, screen, useAdminTheme, useToast } from '../../Components/AdminComponents/ui';
import MiniAlert from '../../Components/GeneralComponents/MiniAlert';

const emptyForm = { name: '', description: '', category: '', image: '', price: '', discount: '0', stock: '', perOrder: '' };

export default function ProductForm() {
  const theme = useAdminTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const email = useUserStore((state) => state.user?.email ?? '');
  const { toast, show, hide } = useToast();
  const [form, setForm] = useState(emptyForm);
  const [categories, setCategories] = useState<string[]>([]);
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
          });
        }
      } catch (error: any) {
        show(error?.message || 'Failed to load', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, [id, show]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled) return;
    setUploading(true);
    try {
      set('image')(await uploadImage(result.assets[0].uri));
    } catch (error: any) {
      show(error?.message || 'Image upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const price = Number(form.price);
    const discount = Number(form.discount || 0);
    const stock = Number(form.stock);
    const perOrder = Number(form.perOrder || 0);

    if (!form.name.trim() || !form.category.trim()) return show('Name and category are required', 'error');
    if (!(price > 0)) return show('Price must be greater than 0', 'error');
    if (!(discount >= 0 && discount < 100)) return show('Discount must be between 0 and 99', 'error');
    if (form.stock.trim() === '' || !Number.isInteger(stock) || stock < 0) return show('Stock must be a whole number', 'error');
    if (!Number.isInteger(perOrder) || perOrder < 0) return show('Max per order must be a whole number', 'error');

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
      }, email);
      router.back();
    } catch (error: any) {
      show(error?.message || 'Failed to save', 'error');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[screen.root, { backgroundColor: theme.background }]}>
      {toast && <MiniAlert message={toast.message} type={toast.type} onHide={hide} />}
      <View style={[screen.row, { paddingHorizontal: 16 }]}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={26} color={theme.text} />
        </TouchableOpacity>
        <Text style={{ color: theme.text, fontSize: 22, fontWeight: '800' }}>{id ? 'Edit product' : 'Add product'}</Text>
      </View>
      {loading ? <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={screen.content} keyboardShouldPersistTaps="handled">
          {form.image ? <Image source={{ uri: form.image }} style={{ width: '100%', height: 180, marginBottom: 8 }} resizeMode="contain" /> : null}
          <Button theme={theme} title="Upload image" icon="image-outline" variant="outline" busy={uploading} onPress={pickImage} style={{ marginBottom: 12 }} />
          <Field theme={theme} label="Image URL" value={form.image} onChangeText={set('image')} />
          <Field theme={theme} label="Name" value={form.name} onChangeText={set('name')} />
          <Field theme={theme} label="Category" value={form.category} onChangeText={set('category')} />
          <View style={screen.wrap}>
            {categories.map((name) => (
              <Chip key={name} theme={theme} label={name} selected={form.category === name} onPress={() => set('category')(name)} />
            ))}
          </View>
          <Field theme={theme} label="Price (EGP)" value={form.price} onChangeText={set('price')} keyboardType="numeric" />
          <Field theme={theme} label="Discount %" value={form.discount} onChangeText={set('discount')} keyboardType="numeric" />
          <Text style={{ color: theme.accent, marginBottom: 12, fontWeight: '700' }}>
            Final price: {formatMoney(effectivePriceOf(form.price, form.discount))}
          </Text>
          <Field theme={theme} label="Stock quantity" value={form.stock} onChangeText={set('stock')} keyboardType="number-pad" />
          <Field theme={theme} label="Max per order (0 = no limit)" value={form.perOrder} onChangeText={set('perOrder')} keyboardType="number-pad" />
          <Field theme={theme} label="Description (one 'Label: value' per line)" value={form.description} onChangeText={set('description')} multiline />
          <Button theme={theme} title={id ? 'Save changes' : 'Add product'} icon="checkmark" busy={saving} onPress={save} />
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}
