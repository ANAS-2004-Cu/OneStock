import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { Button, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { radius } from '../../../Theme/theme';

export default function OfferInfo() {
  const { image, content } = useLocalSearchParams<{ image?: string; content?: string }>();
  const [ratio, setRatio] = useState(16 / 9);

  useEffect(() => {
    if (image) Image.getSize(image, (w, h) => h && setRatio(w / h), () => {});
  }, [image]);

  return (
    <Screen title="Offer" back width={720}>
      {image ? <Image source={{ uri: image }} style={{ width: '100%', aspectRatio: ratio, borderRadius: radius.lg }} resizeMode="cover" /> : null}
      {content ? <Txt size={16} style={{ marginTop: 16, lineHeight: 25 }}>{content}</Txt> : null}
      <Button title="Shop now" icon="bag-outline" onPress={() => router.replace('/Products')} style={{ marginTop: 24 }} />
    </Screen>
  );
}
