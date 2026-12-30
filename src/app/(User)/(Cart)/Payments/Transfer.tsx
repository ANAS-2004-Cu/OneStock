import * as ImagePicker from 'expo-image-picker';
import { Redirect, router } from 'expo-router';
import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { t } from '@/i18n';
import { showToast, useAppStore } from '@/store/app';
import { useCheckoutStore } from '@/store/checkout';
import { uploadImage } from '@/services/images';
import { formatMoney } from '@/utils/shop';
import { placeOrder } from '@/features/shop/placeOrder';
import { Button, Card, Input, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { radius, useColors } from '@/theme';

/** The customer transfers the money, then attaches a screenshot for the store to check. */
export default function Transfer() {
  const c = useColors();
  const request = useCheckoutStore((state) => state.payload);
  const payment = useAppStore((state) => state.store.payment);
  const [receipt, setReceipt] = useState('');
  const [sender, setSender] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  if (!request && !done) return <Redirect href="/CheckOut" />;

  const accounts = [
    { label: 'InstaPay', value: payment.instapay },
    { label: 'Mobile wallet', value: payment.wallet },
  ].filter((account) => account.value);

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) setReceipt(result.assets[0].uri);
  };

  const submit = async () => {
    if (!request) return;
    if (!receipt) return showToast('Attach the transfer screenshot', 'error');
    if (!sender.trim()) return showToast('Enter the number or name you transferred from', 'error');
    setSending(true);
    try {
      const receiptUrl = await uploadImage(receipt);
      if (await placeOrder({ ...request, receiptUrl, sender: sender.trim() })) {
        setDone(true);
        useCheckoutStore.setState({ payload: null });
        router.replace('/Orders');
      }
    } catch (error: any) {
      showToast(error?.message || 'Could not upload the screenshot', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen title={t('Pay by transfer')} back width={520}>
      <Card style={styles.card}>
        <Txt muted>{t('Transfer exactly')}</Txt>
        <Txt size={28} weight="800" color={c.primary}>{formatMoney(request?.expectedTotal)}</Txt>
        {accounts.map((account) => (
          <View key={account.label} style={[styles.account, { borderColor: c.border }]}>
            <Txt muted size={12}>{t(account.label)}</Txt>
            <Txt size={18} weight="800" style={{ userSelect: 'text' }}>{account.value}</Txt>
          </View>
        ))}
      </Card>
      <Card style={styles.card}>
        {receipt ? <Image source={{ uri: receipt }} style={styles.receipt} resizeMode="contain" /> : null}
        <Button variant="soft" icon="image-outline" title={t(receipt ? 'Change screenshot' : 'Attach screenshot')} onPress={pick} style={{ marginBottom: 14 }} />
        <Input label={t('Transferred from (number or name)')} value={sender} onChangeText={setSender} maxLength={80} containerStyle={{ marginBottom: 0 }} />
      </Card>
      <Button title={t('Send order')} icon="checkmark" busy={sending} onPress={submit} />
      <Txt muted size={12} center style={{ marginTop: 10 }}>{t('The order is confirmed after we check the transfer.')}</Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  account: { borderWidth: 1, borderRadius: radius.md, padding: 12, marginTop: 10 },
  receipt: { width: '100%', height: 220, marginBottom: 12 },
});
