import React, { useState } from 'react';
import PaymentScreen from '../../../../Components/shop/PaymentScreen';
import { Input } from '../../../../Components/ui';

export default function MobileWallet() {
  const [phone, setPhone] = useState('');
  return (
    <PaymentScreen
      title="Mobile wallet"
      method="WALLET"
      validate={() => {
        const length = phone.replace(/\D/g, '').length;
        return length < 10 || length > 15 ? 'Enter a valid phone number' : null;
      }}
      details={() => ({ walletnumber: phone.trim() })}
    >
      <Input label="Wallet phone number" icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="01XXXXXXXXX" containerStyle={{ marginBottom: 0 }} />
    </PaymentScreen>
  );
}
