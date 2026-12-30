import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { getUserData } from '@/services/firebase/users';
import { signIn, signOutUser } from '@/services/firebase/auth';
import { t } from '@/i18n';
import { showToast } from '@/store/app';
import { useUserStore } from '@/store/user';
import { Button, Input, Txt } from '@/components/ui';
import AuthScreen, { PasswordInput } from '@/components/layout/AuthScreen';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  // Where to go back to after signing in from the cart.
  const { next } = useLocalSearchParams<{ next?: string }>();

  const submit = async () => {
    if (!email.trim() || !password) return showToast('Enter your email and password', 'error');
    setLoading(true);
    try {
      const result = await signIn(email.trim(), password);
      if (!result.success) return showToast(result.error || 'Could not sign in', 'error');
      const userData: any = await getUserData(result.userId as string);
      if (!userData) return showToast('User not found', 'error');
      if (userData.isBlocked) {
        await signOutUser();
        return showToast('This account is blocked. Contact support on WhatsApp.', 'error');
      }
      await AsyncStorage.setItem('LoginID', result.userId as string);
      useUserStore.getState().login(userData);
      router.replace(userData.isAdmin ? '/admin' : next === 'checkout' ? '/CheckOut' : '/Home');
    } catch {
      showToast('An unexpected error occurred', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen title={t('Welcome back')} subtitle={t('Sign in to continue shopping')}>
      <Input label={t('Email')} icon="mail-outline" placeholder={t('Email Address')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <PasswordInput label={t('Password')} placeholder={t('Password')} value={password} onChangeText={setPassword} autoComplete="password" onSubmitEditing={submit} />
      <Button small variant="ghost" title={t('Forgot password?')} onPress={() => router.push('/ForgetPass')} style={styles.forgot} />
      <Button title={t('Sign In')} busy={loading} onPress={submit} />
      <View style={styles.switch}>
        <Txt muted>{t('New here?')}</Txt>
        <Button small variant="ghost" title={t('Create an account')} onPress={() => router.push('/Register')} />
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'flex-end', marginTop: -8, marginBottom: 8 },
  switch: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 12, flexWrap: 'wrap' },
});
