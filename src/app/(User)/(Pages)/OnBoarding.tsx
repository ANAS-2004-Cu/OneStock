import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { t } from '@/i18n';
import { Button, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { useColors, useLayout } from '@/theme';

const slides = [
  { image: require('../../../../assets/images/welcom.png'), title: 'Welcome to OneStock', text: 'Good products at good prices, all in one place.' },
  { image: require('../../../../assets/images/easy.png'), title: 'Easy shopping, fast delivery', text: 'Order in a few taps and we bring it to your door.' },
  { image: require('../../../../assets/images/payment.png'), title: 'Pay your way', text: 'Cash on delivery or mobile wallet. Bank cards are coming soon.' },
];

export default function OnBoarding() {
  const c = useColors();
  const { height } = useLayout();
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  const finish = () => router.replace('/CategorySelection');

  return (
    <Screen nav={false} width={520} contentStyle={{ flexGrow: 1 }}>
      <Button small variant="ghost" title={t('Skip')} onPress={finish} style={{ alignSelf: 'flex-end', marginTop: 8 }} />
      <View style={styles.slide}>
        <Image source={slide.image} style={{ width: '100%', height: Math.min(340, height * 0.4) }} resizeMode="contain" />
        <Txt size={24} weight="800" center>{t(slide.title)}</Txt>
        <Txt muted size={15} center>{t(slide.text)}</Txt>
      </View>
      <View style={styles.dots}>
        {slides.map((_, i) => <View key={i} style={[styles.dot, { width: i === index ? 24 : 8, backgroundColor: i === index ? c.primary : c.border }]} />)}
      </View>
      <Button title={t(index === slides.length - 1 ? 'Get started' : 'Next')} onPress={() => (index === slides.length - 1 ? finish() : setIndex(index + 1))} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  slide: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 14 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 18 },
  dot: { height: 8, borderRadius: 4 },
});
