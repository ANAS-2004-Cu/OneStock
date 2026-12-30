import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '@/i18n';
import { IconButton } from '@/components/ui';
import { radius, useColors } from '@/theme';

/** The photos of a product: a large one, thumbnails to switch, and a full screen view. */
const Gallery = ({ images, height }: { images: string[]; height: number }) => {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const current = images[index] ?? images[0];
  const step = (by: number) => setIndex((i) => (i + by + images.length) % images.length);

  if (!current) {
    return <View style={[styles.main, { height }]}><Ionicons name="image-outline" size={64} color="#B4BECB" /></View>;
  }

  return (
    <View style={{ gap: 10 }}>
      <TouchableOpacity style={[styles.main, { height }]} activeOpacity={0.9} onPress={() => setZoomed(true)} accessibilityLabel={t('Show image {n}', { n: index + 1 })}>
        <Image source={{ uri: current }} style={styles.image} resizeMode="contain" />
      </TouchableOpacity>
      {images.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {images.map((uri, i) => (
            <TouchableOpacity
              key={`${uri}-${i}`}
              onPress={() => setIndex(i)}
              accessibilityLabel={t('Show image {n}', { n: i + 1 })}
              accessibilityState={{ selected: i === index }}
              style={[styles.thumb, { borderColor: i === index ? c.primary : c.border }]}
            >
              <Image source={{ uri }} style={styles.image} resizeMode="contain" />
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}

      <Modal visible={zoomed} transparent animationType="fade" onRequestClose={() => setZoomed(false)}>
        <View style={[styles.viewer, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
          <Image source={{ uri: current }} style={styles.image} resizeMode="contain" />
          <IconButton filled icon="close" label={t('Close')} onPress={() => setZoomed(false)} style={[styles.close, { top: insets.top + 20 }]} />
          {images.length > 1 ? (
            <View style={styles.arrows}>
              <IconButton filled icon="chevron-back" label={t('Previous image')} onPress={() => step(-1)} />
              <IconButton filled icon="chevron-forward" label={t('Next image')} onPress={() => step(1)} />
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
};

export default Gallery;

const styles = StyleSheet.create({
  // Product photos usually have white backgrounds, so the frame stays white in dark mode too.
  main: { backgroundColor: '#fff', borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', padding: 16 },
  image: { width: '100%', height: '100%' },
  thumb: { width: 68, height: 68, borderRadius: radius.md, borderWidth: 2, backgroundColor: '#fff', padding: 4 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', padding: 16 },
  close: { position: 'absolute', end: 20 },
  arrows: { flexDirection: 'row', justifyContent: 'center', gap: 24, paddingVertical: 16 },
});
