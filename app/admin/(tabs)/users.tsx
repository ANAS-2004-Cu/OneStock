import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, Image, RefreshControl, Text, View } from 'react-native';
import { AdminUser, listUsers, setUserFlags } from '../../../Backend/Firebase/AdminAPI';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { Button, Card, confirmAction, Empty, Field, screen, useAdminTheme, useLoader, useToast } from '../../../Components/AdminComponents/ui';
import MiniAlert from '../../../Components/GeneralComponents/MiniAlert';

export default function AdminUsers() {
  const theme = useAdminTheme();
  const myId = useUserStore((state) => state.user?.uid);
  const { toast, show, hide } = useToast();
  const [search, setSearch] = useState('');
  const { data, loading, reload } = useLoader(listUsers, (message) => show(message, 'error'));

  const keyword = search.trim().toLowerCase();
  const users = (data ?? []).filter((u) => `${u.username} ${u.fullname} ${u.email} ${u.phone}`.toLowerCase().includes(keyword));

  const change = (user: AdminUser, flags: { isAdmin?: boolean; isBlocked?: boolean }, question: string) =>
    confirmAction(user.username || user.email || 'User', question, async () => {
      try {
        await setUserFlags(user.id, flags);
        show('User updated');
        reload();
      } catch (error: any) {
        show(error?.message || 'Failed to update user', 'error');
      }
    });

  return (
    <View style={[screen.root, { backgroundColor: theme.background }]}>
      {toast && <MiniAlert message={toast.message} type={toast.type} onHide={hide} />}
      <Text style={[screen.title, { color: theme.text }]}>Users</Text>
      <View style={{ paddingHorizontal: 16 }}>
        <Field theme={theme} label="Search" value={search} onChangeText={setSearch} placeholder="Name, email or phone" />
      </View>
      <FlatList
        data={users}
        keyExtractor={(item) => item.id}
        contentContainerStyle={screen.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={loading ? null : <Empty theme={theme} text="No users found" />}
        renderItem={({ item }) => (
          <Card theme={theme}>
            <View style={screen.row}>
              {item.image ? <Image source={{ uri: item.image }} style={{ width: 46, height: 46, borderRadius: 23 }} /> : <Ionicons name="person-circle-outline" size={46} color={theme.muted} />}
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontWeight: '700' }}>
                  {item.username || '—'}{item.id === myId ? ' (you)' : ''}
                </Text>
                <Text style={{ color: theme.muted, fontSize: 12 }}>{item.email}</Text>
                {item.phone ? <Text style={{ color: theme.muted, fontSize: 12 }}>{item.phone}</Text> : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                {item.isAdmin && <Text style={{ color: theme.accent, fontWeight: '700' }}>Admin</Text>}
                {item.isBlocked && <Text style={{ color: theme.danger, fontWeight: '700' }}>Blocked</Text>}
              </View>
            </View>
            {item.id !== myId && (
              <View style={[screen.row, { marginTop: 10 }]}>
                <Button
                  theme={theme}
                  style={{ flex: 1 }}
                  variant={item.isBlocked ? 'outline' : 'danger'}
                  title={item.isBlocked ? 'Unblock' : 'Block'}
                  onPress={() => change(item, { isBlocked: !item.isBlocked }, item.isBlocked ? 'Unblock this user?' : 'Block this user?')}
                />
                <Button
                  theme={theme}
                  style={{ flex: 1 }}
                  variant="outline"
                  title={item.isAdmin ? 'Remove admin' : 'Make admin'}
                  onPress={() => change(item, { isAdmin: !item.isAdmin }, item.isAdmin ? 'Remove admin access?' : 'Give this user full admin access?')}
                />
              </View>
            )}
          </Card>
        )}
      />
    </View>
  );
}
