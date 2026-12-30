import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, StyleSheet, TextInputProps, TouchableOpacity, View } from 'react-native';
import { SUPPORT_PHONE } from '@/config';
import { t } from '@/i18n';
import { useColors, useLayout } from '@/theme';
import { Card, Input, Txt } from '@/components/ui';
import Screen, { Logo } from '@/components/layout/Screen';

export const openWhatsApp = () => Linking.openURL(`https://wa.me/${SUPPORT_PHONE.slice(1)}`).catch(() => {});

export const PasswordInput = (props: TextInputProps & { label?: string }) => {
  const c = useColors();
  const [hidden, setHidden] = useState(true);
  return (
    <Input
      icon="lock-closed-outline"
      secureTextEntry={hidden}
      autoCapitalize="none"
      right={(
        <TouchableOpacity onPress={() => setHidden(!hidden)} accessibilityLabel={t(hidden ? 'Show password' : 'Hide password')} hitSlop={8}>
          <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={c.muted} />
        </TouchableOpacity>
      )}
      {...props}
    />
  );
};

/** Centred card used by sign in, sign up and password reset. */
const AuthScreen = ({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) => {
  const c = useColors();
  const { wide } = useLayout();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen back title=" " nav={false} width={460} contentStyle={{ flexGrow: 1 }}>
        <View style={[styles.center, wide && { justifyContent: 'center' }]}>
          <View style={styles.head}>
            <Logo size={44} />
            <Txt size={24} weight="800" center style={{ marginTop: 18 }}>{title}</Txt>
            <Txt muted center>{subtitle}</Txt>
          </View>
          <Card style={{ padding: 20 }}>{children}</Card>
          <TouchableOpacity onPress={openWhatsApp} style={[styles.whatsapp, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
            <Txt weight="700">{t('Contact support on WhatsApp')}</Txt>
          </TouchableOpacity>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
};

export default AuthScreen;

const styles = StyleSheet.create({
  center: { flexGrow: 1 },
  head: { alignItems: 'center', gap: 4, marginBottom: 20 },
  whatsapp: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 14, borderWidth: 1, borderRadius: 12, paddingVertical: 12 },
});
