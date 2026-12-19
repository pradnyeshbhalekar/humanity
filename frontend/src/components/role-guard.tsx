import { Redirect, Stack, usePathname } from 'expo-router';

import type { Role } from '@/lib/api';
import { homeFor, useAuth } from '@/lib/auth';
import { SAGE } from '@/lib/theme';

// Layout for a role's section: sends visitors to login (and back here after), and the other role home.
export function RoleStack({ role }: { role: Role }) {
  const { user } = useAuth();
  const pathname = usePathname();

  if (!user) return <Redirect href={{ pathname: '/login', params: { next: pathname } }} />;
  if (user.role !== role) return <Redirect href={homeFor(user)} />;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: SAGE } }} />;
}
