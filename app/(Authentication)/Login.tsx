import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { getUserData, signIn, signOutUser } from '../../Backend/Firebase/DBAPI';
import { showToast } from '../../Backend/Zustand/AppStore';
import { useUserStore } from '../../Backend/Zustand/UserStore';
import { Button, Input, Txt } from '../../Components/ui';
import AuthScreen, { PasswordInput } from '../../Components/ui/AuthScreen';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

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
      router.replace(userData.isAdmin ? '/admin' : '/Home');
    } catch {
      showToast('An unexpected error occurred', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen title="Welcome back" subtitle="Sign in to continue shopping">
      <Input label="Email" icon="mail-outline" placeholder="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <PasswordInput label="Password" placeholder="Password" value={password} onChangeText={setPassword} autoComplete="password" onSubmitEditing={submit} />
      <Button small variant="ghost" title="Forgot password?" onPress={() => router.push('/ForgetPass')} style={styles.forgot} />
      <Button title="Sign In" busy={loading} onPress={submit} />
      <View style={styles.switch}>
        <Txt muted>New here?</Txt>
        <Button small variant="ghost" title="Create an account" onPress={() => router.push('/Register')} />
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'flex-end', marginTop: -8, marginBottom: 8 },
  switch: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 12, flexWrap: 'wrap' },
});
