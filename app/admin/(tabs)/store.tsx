import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Banner, getStoreConfig, listProducts, saveStoreFields } from '../../../Backend/Firebase/AdminAPI';
import { fetchManageDocs } from '../../../Backend/Firebase/DBAPI';
import { uploadImage } from '../../../Backend/imageUpload';
import { Category, parseCategories } from '../../../Backend/utils/shop';
import { AdminTheme, Button, Card, Chip, confirmAction, Field, screen, useAdminTheme, useLoader, useToast } from '../../../Components/AdminComponents/ui';
import MiniAlert from '../../../Components/GeneralComponents/MiniAlert';

type Section = 'Banners' | 'Featured' | 'Categories' | 'Shipping';
type ShowMessage = (message: string, type?: 'success' | 'error') => void;

const emptyBanner: Banner = { img: '', action: 'offer', content: '', id: '', SearchKey: '' };

/** The shop screens read a cached copy, so refresh it after saving. */
const refreshCache = async () => {
  const result = await fetchManageDocs();
  if (!result.success) return;
  await AsyncStorage.setItem('unUpadtingManageDocs', JSON.stringify(result.unUpadtingManageDocs));
  await AsyncStorage.setItem('UpadtingManageDocs', JSON.stringify(result.UpadtingManageDocs));
};

const pickAndUpload = async (): Promise<string | null> => {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  return result.canceled ? null : uploadImage(result.assets[0].uri);
};

function ImageInput({ theme, value, onChange, show }: { theme: AdminTheme; value: string; onChange: (url: string) => void; show: ShowMessage }) {
  const [busy, setBusy] = useState(false);
  const upload = async () => {
    setBusy(true);
    try {
      const url = await pickAndUpload();
      if (url) onChange(url);
    } catch (error: any) {
      show(error?.message || 'Image upload failed', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Field theme={theme} label="Image URL" value={value} onChangeText={onChange} />
      <Button theme={theme} title="Upload image" icon="image-outline" variant="outline" busy={busy} onPress={upload} style={{ marginBottom: 12 }} />
    </>
  );
}

const RemoveButton = ({ theme, onPress, label }: { theme: AdminTheme; onPress: () => void; label: string }) => (
  <TouchableOpacity onPress={onPress} hitSlop={10} accessibilityLabel={label}>
    <Ionicons name="trash-outline" size={20} color={theme.danger} />
  </TouchableOpacity>
);

export default function AdminStore() {
  const theme = useAdminTheme();
  const { toast, show, hide } = useToast();
  const [section, setSection] = useState<Section>('Banners');
  const [banner, setBanner] = useState<Banner>(emptyBanner);
  const [category, setCategory] = useState<Category>({ name: '', image: '' });
  const [region, setRegion] = useState({ name: '', fee: '' });
  const [list, setList] = useState<'TopSelling' | 'NewArrival'>('TopSelling');
  const [search, setSearch] = useState('');

  const { data, reload } = useLoader(
    async () => {
      const [config, products] = await Promise.all([getStoreConfig(), listProducts()]);
      return { config, products };
    },
    (message) => show(message, 'error'),
  );

  if (!data) {
    return (
      <View style={[screen.root, { backgroundColor: theme.background }]}>
        {toast && <MiniAlert message={toast.message} type={toast.type} onHide={hide} />}
        <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 60 }} />
      </View>
    );
  }

  const { config, products } = data;
  const banners: Banner[] = Array.isArray(config.home.Ad) ? config.home.Ad : [];
  const featured: string[] = Array.isArray(config.home[list]) ? config.home[list].map(String) : [];
  const categories = parseCategories(config.settings.AvilableCategory);
  const fees: Record<string, number> = config.settings.RegionFee ?? {};
  const regions: string[] = Array.isArray(config.settings.AvilableRegion) ? config.settings.AvilableRegion : Object.keys(fees);

  const save = async (docId: string, fields: Record<string, any>) => {
    try {
      await saveStoreFields(docId, fields);
      await refreshCache();
      await reload();
      show('Saved');
      return true;
    } catch (error: any) {
      show(error?.message || 'Failed to save', 'error');
      return false;
    }
  };

  const addBanner = async () => {
    if (!banner.img) return show('Add a banner image first', 'error');
    if (banner.action === 'navigate' && !banner.id) return show('Choose a product', 'error');
    if (banner.action === 'search' && !banner.SearchKey.trim()) return show('Enter a search word', 'error');
    if (await save(config.homeId, { Ad: [...banners, banner] })) setBanner(emptyBanner);
  };

  const toggleFeatured = (id: string) =>
    save(config.homeId, { [list]: featured.includes(id) ? featured.filter((x) => x !== id) : [...featured, id] });

  const saveCategories = (next: Category[]) =>
    save(config.settingsId, { AvilableCategory: next.map((c) => (c.image ? `${c.name},${c.image}` : c.name)) });

  const addCategory = async () => {
    const name = category.name.trim();
    if (!name || name.includes(',')) return show('Enter a name without commas', 'error');
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) return show('Category already exists', 'error');
    if (await saveCategories([...categories, { name, image: category.image.trim() }])) setCategory({ name: '', image: '' });
  };

  const saveRegion = async () => {
    const name = region.name.trim();
    const fee = Number(region.fee);
    if (!name || region.fee.trim() === '' || !(fee >= 0)) return show('Enter a city and a fee', 'error');
    const saved = await save(config.settingsId, {
      AvilableRegion: regions.includes(name) ? regions : [...regions, name],
      RegionFee: { ...fees, [name]: fee },
    });
    if (saved) setRegion({ name: '', fee: '' });
  };

  const removeRegion = (name: string) => {
    const nextFees = { ...fees };
    delete nextFees[name];
    save(config.settingsId, { AvilableRegion: regions.filter((r) => r !== name), RegionFee: nextFees });
  };

  const matches = products.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <View style={[screen.root, { backgroundColor: theme.background }]}>
      {toast && <MiniAlert message={toast.message} type={toast.type} onHide={hide} />}
      <Text style={[screen.title, { color: theme.text }]}>Store</Text>
      <View style={[screen.wrap, { paddingHorizontal: 16 }]}>
        {(['Banners', 'Featured', 'Categories', 'Shipping'] as Section[]).map((name) => (
          <Chip key={name} theme={theme} label={name} selected={section === name} onPress={() => setSection(name)} />
        ))}
      </View>
      <ScrollView contentContainerStyle={screen.content} keyboardShouldPersistTaps="handled">
        {section === 'Banners' && (
          <>
            {banners.map((item, index) => (
              <Card key={`${item.img}-${index}`} theme={theme}>
                <Image source={{ uri: item.img }} style={{ width: '100%', height: 90 }} resizeMode="contain" />
                <View style={[screen.row, { justifyContent: 'space-between', marginTop: 8 }]}>
                  <Text style={{ color: theme.muted, flex: 1 }} numberOfLines={1}>
                    {item.action}: {item.action === 'search' ? item.SearchKey : item.action === 'navigate' ? products.find((p) => p.id === item.id)?.name ?? item.id : item.content}
                  </Text>
                  <RemoveButton theme={theme} label="Delete banner" onPress={() => confirmAction('Delete banner', 'Remove this banner?', () => save(config.homeId, { Ad: banners.filter((_, i) => i !== index) }))} />
                </View>
              </Card>
            ))}
            <Card theme={theme}>
              <Text style={{ color: theme.text, fontWeight: '700', marginBottom: 8 }}>New banner</Text>
              <ImageInput theme={theme} value={banner.img} onChange={(img) => setBanner((prev) => ({ ...prev, img }))} show={show} />
              <View style={screen.wrap}>
                {(['offer', 'navigate', 'search'] as const).map((action) => (
                  <Chip key={action} theme={theme} label={action === 'offer' ? 'Offer page' : action === 'navigate' ? 'Open product' : 'Search'} selected={banner.action === action} onPress={() => setBanner({ ...banner, action })} />
                ))}
              </View>
              {banner.action === 'offer' && <Field theme={theme} label="Offer text" value={banner.content} onChangeText={(content) => setBanner({ ...banner, content })} multiline />}
              {banner.action === 'search' && <Field theme={theme} label="Search word" value={banner.SearchKey} onChangeText={(SearchKey) => setBanner({ ...banner, SearchKey })} />}
              {banner.action === 'navigate' && (
                <View style={screen.wrap}>
                  {products.map((p) => <Chip key={p.id} theme={theme} label={p.name.slice(0, 28)} selected={banner.id === p.id} onPress={() => setBanner({ ...banner, id: p.id })} />)}
                </View>
              )}
              <Button theme={theme} title="Add banner" icon="add" onPress={addBanner} />
            </Card>
          </>
        )}

        {section === 'Featured' && (
          <>
            <View style={screen.wrap}>
              <Chip theme={theme} label="Top Selling" selected={list === 'TopSelling'} onPress={() => setList('TopSelling')} />
              <Chip theme={theme} label="New Arrivals" selected={list === 'NewArrival'} onPress={() => setList('NewArrival')} />
            </View>
            <Field theme={theme} label={`Tap a product to add or remove (${featured.length} selected)`} value={search} onChangeText={setSearch} placeholder="Search products" />
            {matches.map((p) => (
              <TouchableOpacity key={p.id} onPress={() => toggleFeatured(p.id)}>
                <Card theme={theme} style={[screen.row, { marginBottom: 8 }]}>
                  <Ionicons name={featured.includes(p.id) ? 'checkbox' : 'square-outline'} size={22} color={theme.accent} />
                  <Text style={{ color: theme.text, flex: 1 }} numberOfLines={1}>{p.name}</Text>
                </Card>
              </TouchableOpacity>
            ))}
          </>
        )}

        {section === 'Categories' && (
          <>
            {categories.map((item) => (
              <Card key={item.name} theme={theme} style={screen.row}>
                {item.image ? <Image source={{ uri: item.image }} style={{ width: 36, height: 36, borderRadius: 18 }} /> : null}
                <Text style={{ color: theme.text, flex: 1 }}>{item.name}</Text>
                <RemoveButton theme={theme} label={`Delete ${item.name}`} onPress={() => confirmAction('Delete category', `Remove "${item.name}"? Its products are not deleted.`, () => saveCategories(categories.filter((c) => c.name !== item.name)))} />
              </Card>
            ))}
            <Card theme={theme}>
              <Field theme={theme} label="Category name" value={category.name} onChangeText={(name) => setCategory((prev) => ({ ...prev, name }))} />
              <ImageInput theme={theme} value={category.image} onChange={(image) => setCategory((prev) => ({ ...prev, image }))} show={show} />
              <Button theme={theme} title="Add category" icon="add" onPress={addCategory} />
            </Card>
          </>
        )}

        {section === 'Shipping' && (
          <>
            {regions.map((name) => (
              <Card key={name} theme={theme} style={screen.row}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => setRegion({ name, fee: String(fees[name] ?? 0) })}>
                  <Text style={{ color: theme.text }}>{name} · EGP {fees[name] ?? 0}</Text>
                </TouchableOpacity>
                <RemoveButton theme={theme} label={`Delete ${name}`} onPress={() => confirmAction('Delete city', `Stop shipping to ${name}?`, () => removeRegion(name))} />
              </Card>
            ))}
            <Card theme={theme}>
              <Field theme={theme} label="City" value={region.name} onChangeText={(name) => setRegion({ ...region, name })} />
              <Field theme={theme} label="Shipping fee (EGP)" value={region.fee} onChangeText={(fee) => setRegion({ ...region, fee })} keyboardType="numeric" />
              <Button theme={theme} title="Save city" icon="checkmark" onPress={saveRegion} />
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
}
