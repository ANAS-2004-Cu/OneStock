import { Redirect, router } from 'expo-router';
import React, { useState } from 'react';
import { useCheckoutStore } from '../../Backend/Zustand/CheckoutStore';
import { showToast } from '../../Backend/Zustand/AppStore';
import { formatMoney } from '../../Backend/utils/shop';
import { Button, Card, Row } from '../ui';
import Screen from '../ui/Screen';
import { useColors } from '../../Theme/theme';
import { placeOrder } from './placeOrder';

/** Shared layout of the card and wallet steps. No real payment gateway is connected. */
const PaymentScreen = ({ title, method, children, validate, details }: {
  title: string; method: 'CARD' | 'WALLET'; children: React.ReactNode;
  validate: () => string | null; details: () => Record<string, string>;
}) => {
  const c = useColors();
  const payload = useCheckoutStore((state) => state.payload);
  const [paying, setPaying] = useState(false);
  const [done, setDone] = useState(false);

  if (!payload && !done) return <Redirect href="/CheckOut" />;

  const pay = async () => {
    const error = validate();
    if (error) return showToast(error, 'error');
    setPaying(true);
    const ok = await placeOrder({ ...payload, paymentMethod: method, paymentDetails: details() });
    setPaying(false);
    if (ok) {
      setDone(true);
      useCheckoutStore.setState({ payload: null });
      router.replace('/Orders');
    }
  };

  return (
    <Screen title={title} back width={520}>
      <Card style={{ marginBottom: 14 }}>{children}</Card>
      {payload ? (
        <Card style={{ marginBottom: 14 }}>
          <Row label="Subtotal" value={formatMoney(payload.subtotal)} />
          <Row label="Shipping" value={formatMoney(payload.shippingFee)} />
          <Row label="Total" value={formatMoney(payload.total)} strong color={c.primary} />
        </Card>
      ) : null}
      <Button title="Pay and place order" icon="lock-closed-outline" busy={paying} onPress={pay} />
    </Screen>
  );
};

export default PaymentScreen;
