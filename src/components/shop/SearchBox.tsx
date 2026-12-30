import { Ionicons } from '@expo/vector-icons';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleProp, StyleSheet, TextInput, TouchableOpacity, View, ViewStyle } from 'react-native';
import { getProductNameSuggestions } from '@/services/firebase/products';
import { radius, useColors } from '@/theme';
import { isRTL, t } from '@/i18n';
import { Txt } from '@/components/ui';

/** Product search with name suggestions; results open on the Products screen. */
const SearchBox = ({ style }: { style?: StyleProp<ViewStyle> }) => {
  const c = useColors();
  const path = usePathname();
  const params = useGlobalSearchParams<{ searchTerm?: string }>();
  const current = path === '/Products' ? String(params.searchTerm ?? '') : '';
  const [query, setQuery] = useState(current);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [focused, setFocused] = useState(false);

  useEffect(() => setQuery(current), [current]);

  useEffect(() => {
    const text = query.trim().toLowerCase();
    if (!focused || !text) {
      setSuggestions([]);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const result = await getProductNameSuggestions({ limit: 5, searchText: text });
        if (active) setSuggestions((result.items || []).map((item: any) => item.name));
      } catch {
        if (active) setSuggestions([]);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, focused]);

  const submit = (text: string) => {
    setSuggestions([]);
    setFocused(false);
    setQuery(text);
    router.push({ pathname: '/Products', params: { searchTerm: text.trim() } });
  };

  return (
    <View style={[{ zIndex: 30 }, style]}>
      <View style={[styles.box, { backgroundColor: c.surfaceAlt }]}>
        <Ionicons name="search" size={18} color={c.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          // Delayed so a press on a suggestion registers before the list closes.
          onBlur={() => setTimeout(() => setFocused(false), 200)}
          onSubmitEditing={() => query.trim() && submit(query)}
          returnKeyType="search"
          placeholder={t('Search products')}
          accessibilityLabel={t('Search products')}
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.text, textAlign: isRTL() ? 'right' : 'left' }]}
        />
        {query ? (
          <TouchableOpacity accessibilityLabel={t('Clear search')} onPress={() => (current ? submit('') : setQuery(''))} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={c.muted} />
          </TouchableOpacity>
        ) : null}
      </View>
      {focused && suggestions.length > 0 ? (
        <View style={[styles.list, { backgroundColor: c.surface, borderColor: c.border }]}>
          {suggestions.map((name, index) => (
            <TouchableOpacity key={`${name}-${index}`} style={styles.item} onPress={() => submit(name)}>
              <Ionicons name="search-outline" size={15} color={c.muted} />
              <Txt lines={1} style={{ flex: 1 }}>{name}</Txt>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
};

export default SearchBox;

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.pill, paddingHorizontal: 14, height: 44 },
  input: { flex: 1, minWidth: 0, fontSize: 14, height: 44 },
  list: { position: 'absolute', top: 48, left: 0, right: 0, borderWidth: 1, borderRadius: radius.md, paddingVertical: 4, elevation: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
});
