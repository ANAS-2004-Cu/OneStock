import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { checkUsernameExists, getUserData, signUp } from '../../Backend/Firebase/DBAPI';
import { showToast } from '../../Backend/Zustand/AppStore';
import { useUserStore } from '../../Backend/Zustand/UserStore';
import { Button, Input, Txt } from '../../Components/ui';
import AuthScreen, { PasswordInput } from '../../Components/ui/AuthScreen';

const passwordError = (password: string) => {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/\d/.test(password)) return 'Password must contain a number';
  if (!/[A-Z]/.test(password)) return 'Password must contain a capital letter';
  if (!/[a-z]/.test(password)) return 'Password must contain a small letter';
  if (!/[_@#$%]/.test(password)) return 'Password must contain one of @ _ % # $';
  return null;
};

export default function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!username.trim() || !email.trim() || !password) return showToast('Please fill all fields', 'error');
    const invalid = passwordError(password);
    if (invalid) return showToast(invalid, 'error');
    setLoading(true);
    try {
      if (await checkUsernameExists(username)) return showToast('Username is already used', 'error');
      const result: any = await signUp(email.trim(), password, { username: username.trim(), image: '', isAdmin: false, isBlocked: false } as any);
      if (!result.success) {
        const message = String(result.error);
        return showToast(
          message.includes('email-already-in-use') ? 'This email already exists' : message.includes('invalid-email') ? 'Wrong email format' : message,
          'error',
        );
      }
      await AsyncStorage.setItem('LoginID', result.userId);
      useUserStore.getState().login(await getUserData(result.userId) as any);
      showToast(result.verificationSent ? 'Verification email sent. Check your inbox.' : 'Account created');
      router.replace('/OnBoarding');
    } catch {
      showToast('An unexpected error occurred', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen title="Create account" subtitle="It only takes a minute">
      <Input label="Username" icon="person-outline" placeholder="Username" value={username} onChangeText={setUsername} autoCapitalize="none" />
      <Input label="Email" icon="mail-outline" placeholder="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <PasswordInput label="Password" placeholder="Password" value={password} onChangeText={setPassword} onSubmitEditing={submit} />
      <Txt size={12} muted style={{ marginTop: -6, marginBottom: 14 }}>8+ characters with a capital, a small letter, a number and one of @ _ % # $</Txt>
      <Button title="Register" busy={loading} onPress={submit} />
    </AuthScreen>
  );
}
