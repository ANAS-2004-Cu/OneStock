import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { apiPost } from '../../../Backend/api';
import { Chip, IconButton, Txt } from '../../../Components/ui';
import { openWhatsApp } from '../../../Components/ui/AuthScreen';
import Screen from '../../../Components/ui/Screen';
import { radius, useColors } from '../../../Theme/theme';

const SUGGESTIONS = [
  "What's your return and exchange policy?",
  'Do you deliver to all provinces?',
  'Can I track my order?',
  'What payment methods do you accept?',
  "What if there's a problem with the product?",
];

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function ChatBot() {
  const c = useColors();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scroller = useRef<ScrollView>(null);

  const send = async (text = input) => {
    const question = text.trim();
    if (!question || loading) return;
    const history: Message[] = [...messages, { role: 'user', content: question }];
    setMessages(history);
    setInput('');
    const reply = (content: string) => setMessages([...history, { role: 'assistant', content }]);
    setLoading(true);
    try {
      reply((await apiPost<{ reply: string }>('/chat', { messages: history })).reply);
    } catch (error: any) {
      reply(error?.message || 'Could not reach the assistant. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Screen
        title="Support"
        scroll={false}
        width={760}
        right={<IconButton filled icon="logo-whatsapp" color="#25D366" label="WhatsApp support" onPress={openWhatsApp} />}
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
              <Txt size={18} weight="800" center>How can we help?</Txt>
              <View style={styles.suggestions}>
                {SUGGESTIONS.map((s) => <Chip key={s} label={s} onPress={() => send(s)} />)}
              </View>
            </View>
          )}
          {messages.map((message, index) => {
            const mine = message.role === 'user';
            return (
              <View key={index} style={[styles.bubble, mine ? { alignSelf: 'flex-end', backgroundColor: c.primary } : { alignSelf: 'flex-start', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }]}>
                <Txt color={mine ? c.onPrimary : c.text} style={{ lineHeight: 21 }}>{message.content}</Txt>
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
            placeholder="Type your message"
            placeholderTextColor={c.muted}
            accessibilityLabel="Message"
            style={[styles.input, { color: c.text }]}
          />
          <IconButton icon="send" label="Send" color={input.trim() ? c.primary : c.muted} onPress={() => send()} />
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
  bubble: { maxWidth: '85%', borderRadius: radius.lg, paddingVertical: 10, paddingHorizontal: 14 },
  inputBar: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.pill, paddingLeft: 16, paddingRight: 4, marginVertical: 10 },
  input: { flex: 1, minWidth: 0, height: 46, fontSize: 15 },
});
