import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Banner, getStoreConfig, listProducts, saveStoreFields } from '@/services/admin';
import { uploadImage } from '@/services/images';
import { Category, parseCategories } from '@/utils/shop';
import { askConfirm, showToast, useAppStore } from '@/store/app';
import { Button, Card, Chip, IconButton, Input, SkeletonList, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { getProductsByIds } from '@/services/firebase/products';
import { useLoader } from '@/hooks/useLoader';
import { radius, useColors } from '@/theme';

type Section = 'Banners' | 'Featured' | 'Categories' | 'Shipping' | 'Payments';

const emptyBanner: Banner = { img: '', action: 'offer', content: '', id: '', SearchKey: '' };

const pickAndUpload = async (): Promise<string | null> => {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  return result.canceled ? null : uploadImage(result.assets[0].uri);
};

function ImageInput({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const upload = async () => {
    setBusy(true);
    try {
      const url = await pickAndUpload();
      if (url) onChange(url);
    } catch (error: any) {
      showToast(error?.message || 'Image upload failed', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Input label="Image URL" value={value} onChangeText={onChange} autoCapitalize="none" />
      <Button title="Upload image" icon="image-outline" variant="soft" busy={busy} onPress={upload} style={{ marginBottom: 12 }} />
    </>
  );
}

const RemoveButton = ({ onPress, label }: { onPress: () => void; label: string }) => {
  const c = useColors();
  return <IconButton icon="trash-outline" color={c.danger} label={label} onPress={onPress} />;
};

const confirmDelete = (title: string, message: string, onConfirm: () => void) =>
  askConfirm({ title, message, confirmText: 'Delete', danger: true, onConfirm });

function PaymentAccounts({ saved, onSave }: { saved?: { instapay?: string; wallet?: string }; onSave: (value: { instapay: string; wallet: string }) => void }) {
  const [instapay, setInstapay] = useState(saved?.instapay ?? '');
  const [wallet, setWallet] = useState(saved?.wallet ?? '');
  return (
    <Card>
      <Txt muted style={{ marginBottom: 12 }}>Customers can pay by transfer once at least one account is saved.</Txt>
      <Input label="InstaPay address or number" value={instapay} onChangeText={setInstapay} autoCapitalize="none" />
      <Input label="Mobile wallet number" value={wallet} onChangeText={setWallet} keyboardType="phone-pad" />
      <Button title="Save accounts" icon="checkmark" onPress={() => onSave({ instapay: instapay.trim(), wallet: wallet.trim() })} />
    </Card>
  );
}

function FreeShipping({ saved, onSave }: { saved: number; onSave: (value: number) => void }) {
  const [value, setValue] = useState(saved ? String(saved) : '');
  const submit = () => {
    const limit = Number(value || 0);
    if (!(limit >= 0)) return showToast('Enter an amount', 'error');
    onSave(limit);
  };
  return (
    <Card style={styles.card}>
      <Input label="Free shipping for orders of at least (EGP)" placeholder="0 = off" value={value} onChangeText={setValue} keyboardType="numeric" />
      <Button title="Save" icon="checkmark" onPress={submit} />
    </Card>
  );
}

export default function AdminStore() {
  const c = useColors();
  const [section, setSection] = useState<Section>('Banners');
  const [banner, setBanner] = useState<Banner>(emptyBanner);
  const [category, setCategory] = useState<Category>({ name: '', image: '' });
  const [region, setRegion] = useState({ name: '', fee: '' });
  const [list, setList] = useState<'TopSelling' | 'NewArrival'>('TopSelling');
  const [search, setSearch] = useState('');
  // Search reaches the whole catalogue, not just the first page.
  const [found, setFound] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!search.trim()) return setFound([]);
      listProducts(search).then((page) => active && setFound(page.items)).catch(() => {});
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search]);

  const { data, reload } = useLoader(async () => {
    const config = await getStoreConfig();
    // Only the first page plus the products already featured or linked, not the whole catalogue.
    const linked = [...(config.home.TopSelling ?? []), ...(config.home.NewArrival ?? []), ...(config.home.Ad ?? []).map((ad: any) => ad.id)]
      .filter(Boolean).map(String);
    const [page, chosen] = await Promise.all([listProducts(''), getProductsByIds([...new Set(linked)])]);
    const products = [...new Map([...chosen, ...page.items].map((p) => [p.id, p])).values()];
    return { config, products };
  });

  if (!data) {
    return (
      <Screen title="Store" nav={false} width={800}>
        <SkeletonList count={4} />
      </Screen>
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
      await useAppStore.getState().loadStore();
      await reload();
      showToast('Saved');
      return true;
    } catch (error: any) {
      showToast(error?.message || 'Failed to save', 'error');
      return false;
    }
  };

  const addBanner = async () => {
    if (!banner.img) return showToast('Add a banner image first', 'error');
    if (banner.action === 'navigate' && !banner.id) return showToast('Choose a product', 'error');
    if (banner.action === 'search' && !banner.SearchKey.trim()) return showToast('Enter a search word', 'error');
    if (await save(config.homeId, { Ad: [...banners, banner] })) setBanner(emptyBanner);
  };

  const toggleFeatured = (id: string) =>
    save(config.homeId, { [list]: featured.includes(id) ? featured.filter((x) => x !== id) : [...featured, id] });

  const saveCategories = (next: Category[]) =>
    save(config.settingsId, { AvilableCategory: next.map((c) => (c.image ? `${c.name},${c.image}` : c.name)) });

  const addCategory = async () => {
    const name = category.name.trim();
    if (!name || name.includes(',')) return showToast('Enter a name without commas', 'error');
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) return showToast('Category already exists', 'error');
    if (await saveCategories([...categories, { name, image: category.image.trim() }])) setCategory({ name: '', image: '' });
  };

  const saveRegion = async () => {
    const name = region.name.trim();
    const fee = Number(region.fee);
    if (!name || region.fee.trim() === '' || !(fee >= 0)) return showToast('Enter a city and a fee', 'error');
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

  const matches = search.trim() ? found : products;

  return (
    <Screen
      title="Store"
      nav={false}
      width={800}
      onRefresh={reload}
      top={section === 'Featured' ? <Input label={`Tap a product to add or remove (${featured.length} selected)`} icon="search" value={search} onChangeText={setSearch} placeholder="Search products" containerStyle={{ marginBottom: 10 }} /> : null}
    >
      <View style={styles.wrap}>
        {(['Banners', 'Featured', 'Categories', 'Shipping', 'Payments'] as Section[]).map((name) => (
          <Chip key={name} label={name} selected={section === name} onPress={() => setSection(name)} />
        ))}
      </View>

      {section === 'Banners' && (
        <>
          {banners.map((item, index) => (
            <Card key={`${item.img}-${index}`} style={styles.card}>
              <Image source={{ uri: item.img }} style={styles.banner} resizeMode="cover" />
              <View style={styles.line}>
                <Txt muted lines={1} style={{ flex: 1 }}>
                  {item.action}: {item.action === 'search' ? item.SearchKey : item.action === 'navigate' ? products.find((p) => p.id === item.id)?.name ?? item.id : item.content}
                </Txt>
                <RemoveButton label="Delete banner" onPress={() => confirmDelete('Delete banner', 'Remove this banner?', () => save(config.homeId, { Ad: banners.filter((_, i) => i !== index) }))} />
              </View>
            </Card>
          ))}
          <Card style={styles.card}>
            <Txt weight="800" size={16} style={{ marginBottom: 10 }}>New banner</Txt>
            <ImageInput value={banner.img ?? ''} onChange={(img) => setBanner((prev) => ({ ...prev, img }))} />
            <View style={styles.wrap}>
              {(['offer', 'navigate', 'search'] as const).map((action) => (
                <Chip key={action} label={action === 'offer' ? 'Offer page' : action === 'navigate' ? 'Open product' : 'Search'} selected={banner.action === action} onPress={() => setBanner({ ...banner, action })} />
              ))}
            </View>
            {banner.action === 'offer' && <Input label="Offer text" value={banner.content} onChangeText={(content) => setBanner({ ...banner, content })} multiline />}
            {banner.action === 'search' && <Input label="Search word" value={banner.SearchKey} onChangeText={(SearchKey) => setBanner({ ...banner, SearchKey })} />}
            {banner.action === 'navigate' && (
              <View style={styles.wrap}>
                {products.map((p) => <Chip key={p.id} label={p.name.slice(0, 28)} selected={banner.id === p.id} onPress={() => setBanner({ ...banner, id: p.id })} />)}
              </View>
            )}
            <Button title="Add banner" icon="add" onPress={addBanner} />
          </Card>
        </>
      )}

      {section === 'Featured' && (
        <>
          <View style={styles.wrap}>
            <Chip label="Top Selling" selected={list === 'TopSelling'} onPress={() => setList('TopSelling')} />
            <Chip label="New Arrivals" selected={list === 'NewArrival'} onPress={() => setList('NewArrival')} />
          </View>
          {matches.map((p) => (
            <TouchableOpacity key={p.id} onPress={() => toggleFeatured(p.id)} accessibilityRole="checkbox" accessibilityState={{ checked: featured.includes(p.id) }}>
              <Card style={[styles.line, styles.card]}>
                <Ionicons name={featured.includes(p.id) ? 'checkbox' : 'square-outline'} size={22} color={c.primary} />
                <Txt lines={1} style={{ flex: 1 }}>{p.name}</Txt>
              </Card>
            </TouchableOpacity>
          ))}
        </>
      )}

      {section === 'Categories' && (
        <>
          {categories.map((item) => (
            <Card key={item.name} style={[styles.line, styles.card]}>
              {item.image ? <Image source={{ uri: item.image }} style={styles.thumb} /> : null}
              <Txt weight="700" style={{ flex: 1 }}>{item.name}</Txt>
              <RemoveButton label={`Delete ${item.name}`} onPress={() => confirmDelete('Delete category', `Remove "${item.name}"? Its products are not deleted.`, () => saveCategories(categories.filter((x) => x.name !== item.name)))} />
            </Card>
          ))}
          <Card>
            <Input label="Category name" value={category.name} onChangeText={(name) => setCategory((prev) => ({ ...prev, name }))} />
            <ImageInput value={category.image} onChange={(image) => setCategory((prev) => ({ ...prev, image }))} />
            <Button title="Add category" icon="add" onPress={addCategory} />
          </Card>
        </>
      )}

      {section === 'Payments' && <PaymentAccounts saved={config.settings.Payment} onSave={(Payment) => save(config.settingsId, { Payment })} />}

      {section === 'Shipping' && (
        <>
          <FreeShipping saved={Number(config.settings.FreeShippingOver) || 0} onSave={(FreeShippingOver) => save(config.settingsId, { FreeShippingOver })} />
          {regions.map((name) => (
            <Card key={name} style={[styles.line, styles.card]}>
              <TouchableOpacity style={{ flex: 1 }} onPress={() => setRegion({ name, fee: String(fees[name] ?? 0) })}>
                <Txt weight="700">{name}</Txt>
                <Txt muted size={13}>EGP {fees[name] ?? 0} · tap to edit</Txt>
              </TouchableOpacity>
              <RemoveButton label={`Delete ${name}`} onPress={() => confirmDelete('Delete city', `Stop shipping to ${name}?`, () => removeRegion(name))} />
            </Card>
          ))}
          <Card>
            <Input label="City" value={region.name} onChangeText={(name) => setRegion({ ...region, name })} />
            <Input label="Shipping fee (EGP)" value={region.fee} onChangeText={(fee) => setRegion({ ...region, fee })} keyboardType="numeric" />
            <Button title="Save city" icon="checkmark" onPress={saveRegion} />
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  card: { marginBottom: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  banner: { width: '100%', height: 130, borderRadius: radius.md, marginBottom: 6 },
  thumb: { width: 40, height: 40, borderRadius: 20 },
});
