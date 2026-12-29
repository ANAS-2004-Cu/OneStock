import { Redirect, Stack } from 'expo-router';
import { useUserStore } from '@/store/user';

// Guards every admin screen. The real protection is in firestore.rules.
const AdminLayout = () => {
  const isAdmin = useUserStore((state) => Boolean(state.user?.isAdmin && !state.user?.isBlocked));

  if (!isAdmin) return <Redirect href="/Home" />;

  return <Stack screenOptions={{ headerShown: false }} />;
};

export default AdminLayout;
