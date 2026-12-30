import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AdminUser, listUsers, setUserFlags } from '@/services/admin';
import { askConfirm, showToast } from '@/store/app';
import { apiPost } from '@/services/server';
import { useUserStore } from '@/store/user';
import { Avatar, Badge, Button, Card, Empty, Input, SkeletonList, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { useDebounced } from '@/hooks/useDebounced';
import { usePaged } from '@/hooks/usePaged';
import { useColors } from '@/theme';

export default function AdminUsers() {
  const c = useColors();
  const myId = useUserStore((state) => state.user?.uid);
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const { items: users, setItems, loading, reload, hasMore, more } = usePaged(term, (cursor) => listUsers(term, cursor));

  const change = (user: AdminUser, flags: { isAdmin?: boolean; isBlocked?: boolean }, question: string) =>
    askConfirm({
      title: user.username || user.email || 'User',
      message: question,
      onConfirm: async () => {
        setItems((list) => list.map((u) => (u.id === user.id ? { ...u, ...flags } : u)));
        try {
          await setUserFlags(user.id, flags);
          showToast('User updated');
        } catch (error: any) {
          showToast(error?.message || 'Failed to update user', 'error');
        }
        reload();
      },
    });

  const remove = (user: AdminUser) =>
    askConfirm({
      title: `Delete ${user.username || user.email}?`,
      message: 'The account, reviews and saved data are removed for good. Past orders stay without personal details.',
      confirmText: 'Delete',
      danger: true,
      onConfirm: async () => {
        try {
          await apiPost('/users/delete', { userId: user.id });
          showToast('User deleted');
          reload();
        } catch (error: any) {
          showToast(error?.message || 'Failed to delete user', 'error');
        }
      },
    });

  return (
    <Screen title="Users" nav={false} width={1000} onRefresh={reload} top={<Input icon="search" placeholder="Email, username or phone (from the start)" value={search} onChangeText={setSearch} containerStyle={{ marginBottom: 10 }} />}>
      {loading && !users.length ? <SkeletonList count={4} /> : users.length === 0 ? <Empty icon="people-outline" title="No users found" /> : users.map((item) => (
        <Card key={item.id} style={{ marginBottom: 10 }}>
          <View style={styles.row}>
            <Avatar uri={item.image} name={item.username || item.email} />
            <View style={{ flex: 1 }}>
              <Txt weight="800">{item.username || '—'}{item.id === myId ? ' (you)' : ''}</Txt>
              <Txt muted size={13} lines={1}>{item.email}</Txt>
              {item.phone ? <Txt muted size={13}>{item.phone}</Txt> : null}
            </View>
            <View style={{ gap: 4, alignItems: 'flex-end' }}>
              {item.isAdmin ? <Badge label="Admin" color={c.primary} /> : null}
              {item.isBlocked ? <Badge label="Blocked" color={c.danger} /> : null}
            </View>
          </View>
          {item.id !== myId && (
            <View style={[styles.row, { marginTop: 12, justifyContent: 'flex-end' }]}>
              <Button
                small
                variant={item.isBlocked ? 'outline' : 'danger'}
                title={item.isBlocked ? 'Unblock' : 'Block'}
                onPress={() => change(item, { isBlocked: !item.isBlocked }, item.isBlocked ? 'Unblock this user?' : 'Block this user?')}
              />
              <Button
                small
                variant="outline"
                title={item.isAdmin ? 'Remove admin' : 'Make admin'}
                onPress={() => change(item, { isAdmin: !item.isAdmin }, item.isAdmin ? 'Remove admin access?' : 'Give this user full admin access?')}
              />
              {!item.isAdmin ? <Button small variant="danger" icon="trash-outline" title="Delete" onPress={() => remove(item)} /> : null}
            </View>
          )}
        </Card>
      ))}
      {hasMore ? <Button variant="ghost" title="Load more" busy={loading} onPress={more} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 12 } });
