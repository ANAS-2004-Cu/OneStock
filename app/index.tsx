import { Redirect } from 'expo-router';
import { useUserStore } from '../Backend/Zustand/UserStore';

// The root layout has already restored the session.
const Index = () => {
  const isAdmin = useUserStore((state) => state.user?.isAdmin);
  return <Redirect href={isAdmin ? '/admin' : '/Home'} />;
};

export default Index;
