import React, { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Coupon, COUPON_CODE, CouponAudience, couponConditions, couponTitle, CouponType, normalizeCode } from '@shared/coupons';
import { Badge, Button, Card, Chip, Empty, IconButton, Input, SkeletonList, Sheet, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { useLoader } from '@/hooks/useLoader';
import { deleteCoupon, listCoupons, saveCoupon, setCouponActive } from '@/services/admin';
import { askConfirm, showToast, useAppStore } from '@/store/app';
import { useColors } from '@/theme';

const TYPES: { key: CouponType; label: string }[] = [
  { key: 'percent', label: 'Percent' },
  { key: 'fixed', label: 'Fixed amount' },
  { key: 'shipping', label: 'Free shipping' },
];

const AUDIENCES: { key: CouponAudience; label: string; valueLabel?: string }[] = [
  { key: 'all', label: 'Everyone' },
  { key: 'first_order', label: 'First order' },
  { key: 'new_users', label: 'New accounts', valueLabel: 'Account newer than (days)' },
  { key: 'loyal', label: 'Loyal customers', valueLabel: 'Delivered orders needed' },
  { key: 'inactive', label: 'Win back', valueLabel: 'No order for (days)' },
  { key: 'specific', label: 'Specific people' },
];

const PAYMENTS: { key: Coupon['paymentMethod']; label: string }[] = [
  { key: '', label: 'Any payment' },
  { key: 'CASH', label: 'Cash only' },
  { key: 'TRANSFER', label: 'Transfer only' },
];

const blank = {
  code: '', description: '', type: 'percent' as CouponType, value: '', maxDiscount: '', minSubtotal: '', starts: '', ends: '',
  usageLimit: '', perUserLimit: '1', audience: 'all' as CouponAudience, audienceValue: '', emails: '',
  categories: [] as string[], paymentMethod: '' as Coupon['paymentMethod'], isPublic: true, active: true,
};
type Form = typeof blank;

const toDay = (time: number) => (time ? new Date(time - new Date(time).getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '');
const fromDay = (day: string, endOfDay: boolean) => (day ? new Date(`${day}T${endOfDay ? '23:59:59' : '00:00:00'}`).getTime() : 0);
const number = (value: number) => (value ? String(value) : '');

const toForm = (c: Coupon): Form => ({
  code: c.code, description: c.description, type: c.type, value: number(c.value), maxDiscount: number(c.maxDiscount),
  minSubtotal: number(c.minSubtotal), starts: toDay(c.startsAt), ends: toDay(c.endsAt), usageLimit: number(c.usageLimit),
  perUserLimit: number(c.perUserLimit), audience: c.audience, audienceValue: number(c.audienceValue), emails: c.emails.join(', '),
  categories: c.categories, paymentMethod: c.paymentMethod, isPublic: c.isPublic, active: c.active,
});

/** Returns the coupon to store, or a message saying what is wrong with the form. */
const fromForm = (form: Form): Omit<Coupon, 'usedCount'> | string => {
  const code = normalizeCode(form.code);
  if (!COUPON_CODE.test(code)) return 'Code: 3-24 English letters, numbers, - or _';
  const numbers = {
    value: Number(form.value || 0), maxDiscount: Number(form.maxDiscount || 0), minSubtotal: Number(form.minSubtotal || 0),
    usageLimit: Number(form.usageLimit || 0), perUserLimit: Number(form.perUserLimit || 0), audienceValue: Number(form.audienceValue || 0),
  };
  if (Object.values(numbers).some((n) => !Number.isFinite(n) || n < 0)) return 'Numbers must be 0 or more';
  if (form.type !== 'shipping' && !(numbers.value > 0)) return 'Enter the discount value';
  if (form.type === 'percent' && numbers.value > 100) return 'A percentage cannot be above 100';
  if (AUDIENCES.find((a) => a.key === form.audience)?.valueLabel && !numbers.audienceValue) return 'Enter the number for this audience';
  const emails = form.emails.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (form.audience === 'specific' && !emails.length) return 'Add at least one email';
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if ((form.starts && !day.test(form.starts)) || (form.ends && !day.test(form.ends))) return 'Dates look like 2026-12-31';
  const startsAt = fromDay(form.starts, false);
  const endsAt = fromDay(form.ends, true);
  if (Number.isNaN(startsAt) || Number.isNaN(endsAt) || (endsAt && endsAt < startsAt)) return 'Check the dates';
  return {
    code, description: form.description.trim(), type: form.type, ...numbers, startsAt, endsAt, emails,
    audience: form.audience, categories: form.categories, paymentMethod: form.paymentMethod, isPublic: form.isPublic, active: form.active,
  };
};

export default function AdminCoupons() {
  const c = useColors();
  const categories = useAppStore((state) => state.store.categories);
  const { data, loading, reload } = useLoader(listCoupons);
  const [form, setForm] = useState<Form | null>(null);
  const [isNew, setIsNew] = useState(true);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof Form>(key: K) => (value: Form[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      showToast(message);
      reload();
      return true;
    } catch (error: any) {
      showToast(error?.message || 'Something went wrong', 'error');
      return false;
    }
  };

  const save = async () => {
    if (!form) return;
    const coupon = fromForm(form);
    if (typeof coupon === 'string') return showToast(coupon, 'error');
    setSaving(true);
    if (await run(() => saveCoupon(coupon, isNew), 'Coupon saved')) setForm(null);
    setSaving(false);
  };

  const open = (next: Form, creating: boolean) => {
    setIsNew(creating);
    setForm(next);
  };

  const audience = AUDIENCES.find((a) => a.key === form?.audience);

  return (
    <Screen title="Coupons" nav={false} width={900} onRefresh={reload} right={<Button small icon="add" title="New coupon" onPress={() => open(blank, true)} />}>
      {loading && !data ? <SkeletonList count={4} /> : !data?.length ? <Empty icon="gift-outline" title="No coupons yet" /> : data.map((coupon) => (
        <Card key={coupon.code} style={styles.card}>
          <View style={styles.line}>
            <Txt weight="800" size={17} style={{ flex: 1 }}>{coupon.code}</Txt>
            {coupon.endsAt && coupon.endsAt < Date.now() ? <Badge label="Expired" color={c.danger} /> : null}
            {coupon.isPublic ? <Badge label="Listed" color={c.primary} /> : null}
            <Switch value={coupon.active} onValueChange={(active) => { run(() => setCouponActive(coupon.code, active), active ? 'Enabled' : 'Disabled'); }} trackColor={{ true: c.primary, false: c.border }} accessibilityLabel={`${coupon.code} active`} />
          </View>
          <Txt weight="700" color={c.accentText}>{couponTitle(coupon)}</Txt>
          <Txt muted size={13}>{couponConditions(coupon).join(' · ') || 'No conditions'}</Txt>
          <View style={styles.line}>
            <Txt muted size={13} style={{ flex: 1 }}>Used {coupon.usedCount}{coupon.usageLimit ? ` of ${coupon.usageLimit}` : ''}</Txt>
            <Button small variant="soft" icon="create-outline" title="Edit" onPress={() => open(toForm(coupon), false)} />
            <IconButton icon="trash-outline" color={c.danger} label={`Delete ${coupon.code}`} onPress={() => askConfirm({ title: `Delete ${coupon.code}?`, confirmText: 'Delete', danger: true, onConfirm: () => { run(() => deleteCoupon(coupon.code), 'Coupon deleted'); } })} />
          </View>
        </Card>
      ))}

      <Sheet visible={Boolean(form)} onClose={() => setForm(null)} title={isNew ? 'New coupon' : `Edit ${form?.code}`} footer={<Button title="Save coupon" busy={saving} onPress={save} />}>
        {form && (
          <>
            {isNew ? <Input label="Code" value={form.code} onChangeText={set('code')} autoCapitalize="characters" placeholder="WELCOME10" /> : null}
            <Input label="Description (customers see it)" value={form.description} onChangeText={set('description')} />
            <View style={styles.wrap}>{TYPES.map((t) => <Chip key={t.key} label={t.label} selected={form.type === t.key} onPress={() => set('type')(t.key)} />)}</View>
            {form.type !== 'shipping' ? <Input label={form.type === 'percent' ? 'Percent off' : 'Amount off (EGP)'} value={form.value} onChangeText={set('value')} keyboardType="numeric" /> : null}
            {form.type !== 'fixed' ? <Input label="Maximum discount (EGP, empty = no cap)" value={form.maxDiscount} onChangeText={set('maxDiscount')} keyboardType="numeric" /> : null}
            <Input label="Minimum order (EGP)" value={form.minSubtotal} onChangeText={set('minSubtotal')} keyboardType="numeric" />

            <Txt weight="800" style={styles.heading}>Who can use it</Txt>
            <View style={styles.wrap}>{AUDIENCES.map((a) => <Chip key={a.key} label={a.label} selected={form.audience === a.key} onPress={() => set('audience')(a.key)} />)}</View>
            {audience?.valueLabel ? <Input label={audience.valueLabel} value={form.audienceValue} onChangeText={set('audienceValue')} keyboardType="number-pad" /> : null}
            {form.audience === 'specific' ? <Input label="Customer emails (comma separated)" value={form.emails} onChangeText={set('emails')} autoCapitalize="none" multiline /> : null}

            <Txt weight="800" style={styles.heading}>When and how often</Txt>
            <View style={styles.pair}>
              <Input label="Starts" placeholder="YYYY-MM-DD" value={form.starts} onChangeText={set('starts')} containerStyle={{ flex: 1 }} />
              <Input label="Ends" placeholder="YYYY-MM-DD" value={form.ends} onChangeText={set('ends')} containerStyle={{ flex: 1 }} />
            </View>
            <View style={styles.wrap}>
              {[1, 7, 30].map((days) => (
                <Chip key={days} label={days === 1 ? '24 hours' : `${days} days`} onPress={() => setForm((f) => f && ({ ...f, starts: toDay(Date.now()), ends: toDay(Date.now() + days * 86400000) }))} />
              ))}
            </View>
            <View style={styles.pair}>
              <Input label="Total uses (empty = no limit)" value={form.usageLimit} onChangeText={set('usageLimit')} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
              <Input label="Uses per customer" value={form.perUserLimit} onChangeText={set('perUserLimit')} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
            </View>

            <Txt weight="800" style={styles.heading}>Limit to</Txt>
            <View style={styles.wrap}>
              {categories.map(({ name }) => (
                <Chip key={name} label={name} selected={form.categories.includes(name)} onPress={() => set('categories')(form.categories.includes(name) ? form.categories.filter((n) => n !== name) : [...form.categories, name])} />
              ))}
            </View>
            <View style={styles.wrap}>{PAYMENTS.map((p) => <Chip key={p.label} label={p.label} selected={form.paymentMethod === p.key} onPress={() => set('paymentMethod')(p.key)} />)}</View>
            <View style={[styles.line, { marginBottom: 10 }]}>
              <Txt style={{ flex: 1 }}>List it under “My coupons” for eligible customers</Txt>
              <Switch value={form.isPublic} onValueChange={set('isPublic')} trackColor={{ true: c.primary, false: c.border }} />
            </View>
          </>
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  pair: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  heading: { marginTop: 6, marginBottom: 8 },
});
