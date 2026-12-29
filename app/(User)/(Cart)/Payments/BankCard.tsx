import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import PaymentScreen from '../../../../Components/shop/PaymentScreen';
import { Input } from '../../../../Components/ui';

const digits = (value: string) => value.replace(/\D/g, '');

export default function BankCard() {
  const [number, setNumber] = useState('');
  const [name, setName] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [cvv, setCvv] = useState('');

  const validate = () => {
    const card = digits(number);
    if (card.length < 12 || card.length > 19) return 'Invalid card number';
    const mm = Number(month);
    const yy = Number(year);
    if (!(mm >= 1 && mm <= 12)) return 'Invalid expiry month';
    const now = new Date();
    const thisYear = now.getFullYear() % 100;
    if (!(yy > thisYear || (yy === thisYear && mm >= now.getMonth() + 1)) || yy > thisYear + 25) return 'The card is expired or the year is wrong';
    if (digits(cvv).length < 3) return 'Invalid CVV';
    if (!name.trim()) return 'Enter the cardholder name';
    return null;
  };

  return (
    <PaymentScreen
      title="Card payment"
      method="CARD"
      validate={validate}
      // Only the last four digits are stored; the number and CVV never leave the screen.
      details={() => ({ cardHolderName: name.trim(), cardLast4: digits(number).slice(-4) })}
    >
      <Input label="Card number" icon="card-outline" value={number} onChangeText={setNumber} keyboardType="number-pad" maxLength={19} placeholder="0000 0000 0000 0000" />
      <View style={styles.row}>
        <Input label="Month" value={month} onChangeText={setMonth} keyboardType="number-pad" maxLength={2} placeholder="MM" containerStyle={styles.third} />
        <Input label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={2} placeholder="YY" containerStyle={styles.third} />
        <Input label="CVV" value={cvv} onChangeText={setCvv} keyboardType="number-pad" maxLength={4} placeholder="123" secureTextEntry containerStyle={styles.third} />
      </View>
      <Input label="Cardholder name" value={name} onChangeText={setName} containerStyle={{ marginBottom: 0 }} />
    </PaymentScreen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 10 }, third: { flex: 1 } });
