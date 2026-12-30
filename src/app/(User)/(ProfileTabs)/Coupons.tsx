import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Empty, SkeletonList, Txt } from '@/components/ui';
import { t } from '@/i18n';
import Screen from '@/components/layout/Screen';
import { apiPost } from '@/services/server';
import { showToast } from '@/store/app';
import { useUserStore } from '@/store/user';
import { useColors } from '@/theme';

interface MyCoupon { code: string; title: string; description: string; conditions: string[] }

export default function Coupons() {
  const c = useColors();
  const signedIn = useUserStore((state) => state.isLoggedIn);
  const [coupons, setCoupons] = useState<MyCoupon[] | null>(null);

  const load = useCallback(async () => {
    if (!signedIn) return setCoupons([]);
    try {
      setCoupons((await apiPost<{ coupons: MyCoupon[] }>('/coupons/mine', {})).coupons);
    } catch (error: any) {
      setCoupons([]);
      showToast(error?.message || 'Could not load your coupons', 'error');
    }
  }, [signedIn]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen title={t('My coupons')} back width={640} onRefresh={load}>
      {coupons === null ? <SkeletonList height={140} /> : coupons.length === 0 ? (
        <Empty icon="pricetag-outline" title={t('No coupons right now')} text={t('Offers made for you will show up here.')} action={signedIn ? undefined : t('Sign in')} onAction={() => router.push('/Login')} />
      ) : coupons.map((coupon) => (
        <Card key={coupon.code} style={styles.card}>
          <Txt size={20} weight="800" color={c.accentText}>{t(coupon.title)}</Txt>
          {coupon.description ? <Txt>{coupon.description}</Txt> : null}
          {coupon.conditions.map((condition) => <Txt key={condition} muted size={13}>• {t(condition)}</Txt>)}
          <View style={[styles.row, { borderTopColor: c.border }]}>
            <Txt weight="800" size={17} style={{ letterSpacing: 1, userSelect: 'text' }}>{coupon.code}</Txt>
            <Button small title={t('Use at checkout')} onPress={() => router.push({ pathname: '/CheckOut', params: { code: coupon.code } })} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 12, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, borderTopWidth: 1, borderStyle: 'dashed', marginTop: 10, paddingTop: 12 },
});
