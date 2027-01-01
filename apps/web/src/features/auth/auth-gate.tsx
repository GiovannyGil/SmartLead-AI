'use client';

import * as React from 'react';
import type { AuthUser } from '@smartlead/shared-types';
import { AppShell } from '@/components/layout/app-shell';

interface AuthContextValue {
  user: AuthUser;
  isAdmin: boolean;
  canWrite: boolean;
}

const LOCAL_USER: AuthUser = {
  id: 'local',
  email: 'local@smartlead.ai',
  name: 'Uso personal',
  role: 'ADMIN',
  isActive: true,
  createdAt: new Date(0).toISOString(),
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = React.useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth debe usarse dentro de AuthGate');
  }
  return value;
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  return (
    <AuthContext.Provider
      value={{ user: LOCAL_USER, isAdmin: true, canWrite: true }}
    >
      <AppShell>{children}</AppShell>
    </AuthContext.Provider>
  );
}
