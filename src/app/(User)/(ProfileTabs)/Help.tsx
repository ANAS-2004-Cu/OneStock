import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { showToast } from '@/store/app';
import { useUserStore } from '@/store/user';
import { Button, Card, IconName, Txt } from '@/components/ui';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/config';
import { openWhatsApp } from '@/components/layout/AuthScreen';
import { isRTL, t } from '@/i18n';
import Screen from '@/components/layout/Screen';
import { useColors } from '@/theme';

const topics: { title: string; text: string; icon: IconName; href: any; needsAccount?: boolean }[] = [
  { title: 'Account information', text: 'Update your details', icon: 'person-outline', href: '/EditProfile', needsAccount: true },
  { title: 'Password and login', text: 'Reset your password', icon: 'key-outline', href: '/ForgetPass' },
  { title: 'Addresses', text: 'Manage delivery addresses', icon: 'location-outline', href: '/Address', needsAccount: true },
  { title: 'Orders and tracking', text: 'Follow your orders', icon: 'cube-outline', href: '/Orders', needsAccount: true },
];

export default function Help() {
  const c = useColors();
  const signedIn = useUserStore((state) => state.isLoggedIn);
  const contacts: { label: string; icon: IconName; color: string; open: () => void }[] = [
    { label: 'WhatsApp', icon: 'logo-whatsapp', color: '#25D366', open: openWhatsApp },
    { label: 'Call us', icon: 'call', color: c.primary, open: () => { Linking.openURL(`tel:${SUPPORT_PHONE}`); } },
    { label: 'Email us', icon: 'mail', color: c.accent, open: () => { Linking.openURL(`mailto:${SUPPORT_EMAIL}`); } },
  ];

  return (
    <Screen title={t('Help and support')} back width={720}>
      <Card>
        {topics.map((topic, index) => (
          <TouchableOpacity
            key={topic.title}
            style={[styles.topic, index > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}
            onPress={() => (topic.needsAccount && !signedIn ? showToast('Please sign in first', 'error') : router.push(topic.href))}
          >
            <Ionicons name={topic.icon} size={22} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Txt weight="700">{t(topic.title)}</Txt>
              <Txt muted size={13}>{t(topic.text)}</Txt>
            </View>
            <Ionicons name={isRTL() ? 'chevron-back' : 'chevron-forward'} size={18} color={c.muted} />
          </TouchableOpacity>
        ))}
      </Card>

      <Txt weight="800" size={17} style={{ marginTop: 22, marginBottom: 10 }}>{t('Contact us')}</Txt>
      <View style={styles.contacts}>
        {contacts.map((contact) => (
          <TouchableOpacity key={contact.label} onPress={contact.open} style={[styles.contact, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Ionicons name={contact.icon} size={28} color={contact.color} />
            <Txt weight="700" size={13}>{t(contact.label)}</Txt>
          </TouchableOpacity>
        ))}
      </View>
      <Button icon="chatbubble-ellipses-outline" title={t('Ask the assistant')} onPress={() => router.push('/ChatBot')} style={{ marginTop: 16 }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topic: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  contacts: { flexDirection: 'row', gap: 10 },
  contact: { flex: 1, alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingVertical: 16 },
});
