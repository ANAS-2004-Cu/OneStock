import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useUserStore } from "../../../Backend/Zustand/UserStore";
import { darkTheme, lightTheme } from '../../../Theme/Tabs/ChatBotTheme';

const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_API_KEY;
const GEMINI_MODEL = process.env.EXPO_PUBLIC_GEMINI_MODEL || 'gemini-3.6-flash';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const SYSTEM_PROMPT = `You are the customer support assistant of OneStock, an online store in Egypt.
Answer briefly, in the language of the customer (Egyptian Arabic or English).
Facts: delivery takes 1-3 working days in Cairo and Giza. Support is available daily 10am-8pm except Friday.
Returns are accepted within 14 days if the item is in its original condition.
Payment methods: cash on delivery, bank card, mobile wallet. Orders can be changed only before shipping, via support (WhatsApp +201032672532).
Order status is shown in Profile > Orders. If you don't know something, say so and suggest contacting support.`;

const suggestions = [
  "What's your return and exchange policy?",
  "Do you deliver to all provinces?",
  "Any deals or discounts right now?",
  "Can I track my order?",
  "What payment methods do you accept?",
  "What should I do if there's a problem with the product?",
  "Which products are on sale right now?"
];

export default function GeminiChat() {
  const { user: userData, isLoggedIn } = useUserStore();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [theme, setTheme] = useState(lightTheme);
  const [themeVersion, setThemeVersion] = useState(0);
  const loadTheme = useCallback(() => {
    let isActive = true;

    (async () => {
      try {
        const themeMode = await AsyncStorage.getItem("ThemeMode");
        const isDarkMode = themeMode === "2";
        const nextTheme = isDarkMode ? { ...darkTheme } : { ...lightTheme };

        if (isActive) {
          setTheme(() => nextTheme);
          setThemeVersion((value) => value + 1);
        }
      } catch (error) {
        console.error("Failed to load theme:", error);
      }
    })();

    return () => {
      isActive = false;
    };
  }, []);

  useFocusEffect(loadTheme);

  const sendMessage = async (text = input) => {
    const question = text.trim();
    if (!question || loading) return;

    const userMessage = { role: 'user', content: question };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput('');
    setShowSuggestions(false);

    if (!GOOGLE_API_KEY) {
      setMessages([...updatedMessages, { role: 'assistant', content: 'The assistant is not configured yet. Please contact support.' }]);
      return;
    }
    setLoading(true);

    try {
      const contents = updatedMessages.map((message) => ({
        role: message.role === 'user' ? 'user' : 'model',
        parts: [{ text: message.content }]
      }));

      const response = await axios.post(GEMINI_API_URL, {
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents
      }, {
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': GOOGLE_API_KEY
        }
      });

      const botReply = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response';

      setMessages([...updatedMessages, { role: 'assistant', content: botReply }]);
    } catch {
      setMessages([...updatedMessages, {
        role: 'assistant',
        content: 'Could not reach the assistant. Please try again.'
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestionPress = (text) => {
    sendMessage(text);
  };

  const renderItem = ({ item }) => (
    <View style={[
      styles.messageRow,
      item.role === 'user' ? styles.userRow : styles.botRow
    ]}>
      {item.role === 'assistant' && (
        <FontAwesome5 name="robot" size={24} color={theme.robotIcon.color} />
      )}
      <View style={[
        styles.bubble,
        item.role === 'user'
          ? [styles.userBubble, theme.userBubble]
          : [styles.botBubble, theme.botBubble]
      ]}>
        <Text style={[styles.bubbleText, theme.bubbleText]}>{item.content}</Text>
      </View>
      {item.role === 'user' && (isLoggedIn ? (
        <Image source={{ uri: userData?.image }} style={[styles.icon, styles.userImage]} />
      ) : (
        <Icon name="person-circle" size={24} color={theme.userIcon.color} style={styles.icon} />
      ))}
    </View>
  );

  return (
    <View style={[styles.container, theme.container]} key={themeVersion}>
      <View style={styles.headerContainer}>
        <Text style={[styles.headerText, theme.headerText]}>I&apos;m here for you, anytime!</Text>
      </View>
      <FlatList
        data={messages}
        renderItem={renderItem}
        keyExtractor={(_, idx) => idx.toString()}
        extraData={themeVersion}
        contentContainerStyle={styles.messagesContainer}
      />

      {showSuggestions && (
        <View style={styles.suggestionsContainer}>
          <View style={styles.suggestionsList}>
            {suggestions.map((text, index) => (
              <TouchableOpacity
                key={index}
                onPress={() => handleSuggestionPress(text)}
                style={[styles.suggestionButton, theme.suggestionButton]}
              >
                <Text style={[styles.suggestionText, theme.suggestionText]}>{text}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      <View style={[styles.inputContainer, theme.inputContainer]}>
        <TextInput
          style={[styles.input, theme.input]}
          value={input}
          onChangeText={setInput}
          placeholder="Type your message..."
          placeholderTextColor={theme.placeholderTextColor || (theme.isDark ? "#8a8a8a" : "#757575")}
          editable={!loading}
        />

        {loading ? (
          <ActivityIndicator style={styles.loader} color={theme.loader.color} />
        ) : (
          <TouchableOpacity
            style={[styles.sendButton, theme.sendButton]}
            onPress={() => sendMessage()}
            disabled={!input.trim()}
          >
            <Icon name="send" size={24} color={theme.sendIcon.color} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  botRow: {
    justifyContent: 'flex-start',
  },
  userRow: {
    justifyContent: 'flex-end',
  },
  icon: {
    marginHorizontal: 6,
  },
  userImage: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e0e0e0'
  },
  header: {
    paddingVertical: 16,
    alignItems: 'center',
    borderRadius: 200,
    marginBottom: 12
  },
  container: {
    flex: 1,
    paddingTop: 30,
    paddingHorizontal: 5,
    paddingBottom: 10,
  },
  messagesContainer: {
    paddingBottom: 16
  },
  bubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 16,
    marginBottom: 8,
  },
  userBubble: {
    alignSelf: 'flex-end',
    borderBottomRightRadius: 0
  },
  botBubble: {
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 0
  },
  bubbleText: {
    fontSize: 16
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    padding: 8,
    borderRadius: 24
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginRight: 8,
    fontSize: 16,
  },
  sendButton: {
    borderRadius: 24,
    padding: 10,
  },
  loader: {
    marginHorizontal: 8,
  },
  suggestionsTitle: {
    fontWeight: 'bold',
    marginBottom: 5,
  },
  suggestionButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 15,
    marginRight: 6,
    marginBottom: 6
  },
  suggestionText: {
    fontSize: 14
  },
  headerContainer: {
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  suggestionsContainer: {
    marginTop: 20,
    paddingBottom: 20,
  },
  suggestionsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
});
