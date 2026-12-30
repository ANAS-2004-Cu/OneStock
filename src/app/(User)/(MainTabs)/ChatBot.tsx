import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { apiPost } from '@/services/server';
import { useChatStore, ChatMessage } from '@/store/chat';
import { useUserStore } from '@/store/user';
import { formatMoney } from '@/utils/shop';
import { Chip, IconButton, Txt } from '@/components/ui';
import { openWhatsApp } from '@/components/layout/AuthScreen';
import { isRTL, t } from '@/i18n';
import Screen from '@/components/layout/Screen';
import { radius, useColors } from '@/theme';

const SUGGESTIONS = [
  'رشحلي منتجات',
  'الشحن بكام؟',
  'أوردري وصل لفين؟',
  'عندي كوبونات خصم؟',
  "What's your return policy?",
];

/** Arabic replies read right to left. */
const isArabic = (text: string) => /^[^A-Za-z]*[\u0600-\u06FF]/.test(text);

export default function ChatBot() {
  const c = useColors();
  const userId = useUserStore((state) => state.user?.uid ?? '');
  const owner = useChatStore((state) => state.owner);
  const saved = useChatStore((state) => state.messages);
  // Another account on the same device must not see the previous conversation.
  const messages = owner === userId ? saved : [];
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scroller = useRef<ScrollView>(null);

  const send = async (text = input) => {
    const question = text.trim();
    if (!question || loading) return;
    const history: ChatMessage[] = [...messages, { role: 'user', content: question }];
    const show = (list: ChatMessage[]) => useChatStore.setState({ messages: list, owner: userId });
    show(history);
    setInput('');
    setLoading(true);
    try {
      const answer = await apiPost<{ reply: string; products?: ChatMessage['products'] }>('/chat', {
        messages: history.map(({ role, content }) => ({ role, content })),
      });
      show([...history, { role: 'assistant', content: answer.reply, products: answer.products }]);
    } catch (error: any) {
      show([...history, { role: 'assistant', content: t(error?.message || 'Could not reach the assistant. Please try again.') }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen
        title={t('Support')}
        scroll={false}
        width={760}
        right={<IconButton filled icon="logo-whatsapp" color="#25D366" label={t('WhatsApp support')} onPress={openWhatsApp} />}
      >
        <ScrollView
          ref={scroller}
          style={{ flex: 1 }}
          contentContainerStyle={styles.messages}
          onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 && (
            <View style={styles.intro}>
              <View style={[styles.bot, { backgroundColor: c.primarySoft }]}>
                <Ionicons name="chatbubbles-outline" size={34} color={c.primary} />
              </View>
              <Txt size={18} weight="800" center>{t('How can we help?')}</Txt>
              <View style={styles.suggestions}>
                {SUGGESTIONS.map((s) => <Chip key={s} label={t(s)} onPress={() => send(t(s))} />)}
              </View>
            </View>
          )}
          {messages.map((message, index) => {
            const mine = message.role === 'user';
            return (
              <View key={index} style={[styles.bubble, mine ? { alignSelf: 'flex-end', backgroundColor: c.primary } : { alignSelf: 'flex-start', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }]}>
                <Txt color={mine ? c.onPrimary : c.text} style={{ lineHeight: 22, writingDirection: isArabic(message.content) ? 'rtl' : 'ltr', textAlign: isArabic(message.content) ? 'right' : 'left' }}>{message.content}</Txt>
                {message.products?.length ? (
                  <View style={styles.products}>
                    {message.products.map((p) => <Chip key={p.id} label={`${p.name} · ${formatMoney(p.price)}`} onPress={() => router.push({ pathname: '/SinglePage', params: { productId: p.id } })} />)}
                  </View>
                ) : null}
              </View>
            );
          })}
          {loading ? <ActivityIndicator color={c.primary} style={{ alignSelf: 'flex-start', margin: 8 }} /> : null}
        </ScrollView>
        <View style={[styles.inputBar, { backgroundColor: c.surface, borderColor: c.border }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => send()}
            placeholder={t('Type your message')}
            placeholderTextColor={c.muted}
            accessibilityLabel={t('Message')}
            style={[styles.input, { color: c.text, textAlign: isRTL() ? 'right' : 'left' }]}
          />
          <IconButton icon="send" label={t('Send')} color={input.trim() ? c.primary : c.muted} onPress={() => send()} />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  messages: { flexGrow: 1, gap: 10, paddingVertical: 8 },
  intro: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14 },
  bot: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  products: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  bubble: { maxWidth: '85%', borderRadius: radius.lg, paddingVertical: 10, paddingHorizontal: 14 },
  inputBar: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.pill, paddingStart: 16, paddingEnd: 4, marginVertical: 10 },
  input: { flex: 1, minWidth: 0, height: 46, fontSize: 15 },
});
