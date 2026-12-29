import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { updateUserData } from '../../../Backend/Firebase/DBAPI';
import { askConfirm, showToast, useAppStore } from '../../../Backend/Zustand/AppStore';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { Badge, Button, Card, Chip, Empty, Input, Sheet, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { useColors } from '../../../Theme/theme';

const empty = { id: '', FullName: '', Street: '', City: '', State: '', ZIP: '', Phone: '', isDefault: false };
type AddressForm = typeof empty;

export default function Address() {
  const c = useColors();
  const user = useUserStore((state) => state.user);
  const regions = useAppStore((state) => state.store.regions);
  const [form, setForm] = useState<AddressForm | null>(null);
  const [saving, setSaving] = useState(false);
  const addresses = [...((user?.Addresses ?? []) as AddressForm[])].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  const cities = regions.length ? regions : ['cairo', 'giza'];

  const persist = async (next: AddressForm[], message: string) => {
    if (!user?.uid) return false;
    useUserStore.getState().setUser({ ...user, Addresses: next });
    const response = await updateUserData(user.uid, { Addresses: next });
    if (!response.success) {
      useUserStore.getState().setUser(user);
      showToast(response.error || 'Failed to update addresses', 'error');
      return false;
    }
    showToast(message);
    return true;
  };

  const save = async () => {
    if (!form) return;
    const missing = (['FullName', 'Street', 'City', 'Phone'] as const).find((key) => !String(form[key] ?? '').trim());
    if (missing) return showToast(`${missing === 'FullName' ? 'Full name' : missing} is required`, 'error');
    const editing = Boolean(form.id);
    const entry = { ...form, id: form.id || Date.now().toString(), isDefault: form.isDefault || addresses.length === 0 };
    let next = editing ? addresses.map((a) => (a.id === entry.id ? entry : a)) : [...addresses, entry];
    if (entry.isDefault) next = next.map((a) => ({ ...a, isDefault: a.id === entry.id }));
    setSaving(true);
    if (await persist(next, editing ? 'Address updated' : 'Address added')) setForm(null);
    setSaving(false);
  };

  const remove = (id: string) =>
    askConfirm({
      title: 'Delete this address?',
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => persist(addresses.filter((a) => a.id !== id), 'Address deleted'),
    });

  const field = (key: keyof AddressForm) => ({
    value: String(form?.[key] ?? ''),
    onChangeText: (value: string) => setForm((f) => (f ? { ...f, [key]: value } : f)),
  });

  return (
    <Screen title="Addresses" back width={640}>
      {addresses.length === 0 ? (
        <Empty icon="location-outline" title="No saved addresses" text="Add one for a faster checkout." action="Add address" onAction={() => setForm(empty)} />
      ) : (
        <>
          {addresses.map((address) => (
            <Card key={address.id} style={styles.card}>
              <View style={styles.head}>
                <Txt weight="800" style={{ flex: 1 }}>{address.FullName}</Txt>
                {address.isDefault ? <Badge label="Default" color={c.success} /> : null}
              </View>
              <Txt muted>{address.Street}</Txt>
              <Txt muted>{[address.City, address.State, address.ZIP].filter(Boolean).join(', ')}</Txt>
              <Txt muted>{address.Phone}</Txt>
              <View style={styles.actions}>
                <Button small variant="soft" icon="create-outline" title="Edit" onPress={() => setForm({ ...empty, ...address })} />
                {!address.isDefault && (
                  <Button small variant="outline" title="Set as default" onPress={() => persist(addresses.map((a) => ({ ...a, isDefault: a.id === address.id })), 'Default address updated')} />
                )}
                <Button small variant="danger" icon="trash-outline" title="Delete" onPress={() => remove(address.id)} />
              </View>
            </Card>
          ))}
          <Button icon="add" title="Add address" onPress={() => setForm(empty)} />
        </>
      )}

      <Sheet visible={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? 'Edit address' : 'New address'} footer={<Button title="Save address" busy={saving} onPress={save} />}>
        <Input label="Full name" {...field('FullName')} />
        <Input label="Street and building" {...field('Street')} />
        <Txt size={13} weight="600" muted style={{ marginBottom: 6 }}>City</Txt>
        <View style={styles.cities}>
          {cities.map((city) => <Chip key={city} label={city} selected={form?.City === city} onPress={() => field('City').onChangeText(city)} />)}
        </View>
        <Input label="State / area" {...field('State')} />
        <Input label="ZIP code" keyboardType="number-pad" {...field('ZIP')} />
        <Input label="Phone" keyboardType="phone-pad" {...field('Phone')} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 12, gap: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  cities: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
});
