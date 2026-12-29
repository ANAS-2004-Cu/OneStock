import * as NavigationBar from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import { useAppStore } from '../Backend/Zustand/AppStore';
import { useUserStore } from '../Backend/Zustand/UserStore';
import { Empty, Overlays } from '../Components/ui';
import { useColors } from '../Theme/theme';

/** Loads the theme, store content and session before any screen, so deep links and refreshes work. */
const RootLayout = () => {
  const c = useColors();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const boot = useCallback(async () => {
    setStatus('loading');
    try {
      await useAppStore.getState().loadTheme();
      await useAppStore.getState().loadStore();
      await useUserStore.getState().bootstrapAuth();
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    boot();
    if (Platform.OS === 'android') {
      NavigationBar.setVisibilityAsync('hidden');
      NavigationBar.setBehaviorAsync('overlay-swipe');
    }
  }, [boot]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      {status === 'ready' ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
      ) : status === 'error' ? (
        <Empty icon="cloud-offline-outline" title="Connection problem" text="Check your internet connection and try again." action="Try again" onAction={boot} />
      ) : (
        <View style={styles.splash}>
          <Image source={require('../assets/images/Logo.gif')} style={styles.logo} resizeMode="contain" />
        </View>
      )}
      <Overlays />
    </View>
  );
};

export default RootLayout;

const styles = StyleSheet.create({
  // The animation has a white background, so the splash stays white in both themes.
  splash: { flex: 1, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  logo: { width: '80%', maxWidth: 420, height: '60%' },
});
