import React, { useState } from 'react';
import { resetPassword } from '@/services/firebase/auth';
import { t } from '@/i18n';
import { showToast } from '@/store/app';
import { Button, Input } from '@/components/ui';
import AuthScreen from '@/components/layout/AuthScreen';
import { goBack } from '@/components/layout/Screen';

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
    <AuthScreen title={t('Forgot password')} subtitle={t('We will email you a link to choose a new one')}>
      <Input label={t('Email')} icon="mail-outline" placeholder={t('Email Address')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" onSubmitEditing={submit} />
      <Button title={t('Send reset link')} busy={loading} onPress={submit} />
    </AuthScreen>
  );
}
