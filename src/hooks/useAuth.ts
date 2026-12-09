import { createContext, useContext } from 'react';
import { User } from 'firebase/auth';
import { logOut } from '@/utils/auth';

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  logOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  logOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);
