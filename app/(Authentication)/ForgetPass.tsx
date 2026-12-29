import React, { useState } from 'react';
import { resetPassword } from '../../Backend/Firebase/DBAPI';
import { showToast } from '../../Backend/Zustand/AppStore';
import { Button, Input } from '../../Components/ui';
import AuthScreen from '../../Components/ui/AuthScreen';
import { goBack } from '../../Components/ui/Screen';

export default function ForgetPass() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return showToast('Please enter a valid email address', 'error');
    setLoading(true);
    const result: any = await resetPassword(email.trim()).catch(() => ({ success: false }));
    setLoading(false);
    if (!result.success) return showToast(result.error || 'Failed to send the reset email', 'error');
    showToast('Reset link sent to your email');
    goBack();
  };

  return (
    <AuthScreen title="Forgot password" subtitle="We will email you a link to choose a new one">
      <Input label="Email" icon="mail-outline" placeholder="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" onSubmitEditing={submit} />
      <Button title="Send reset link" busy={loading} onPress={submit} />
    </AuthScreen>
  );
}
