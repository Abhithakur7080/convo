"use client";

import {
  createContext,
  useCallback,
  useContext,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import type { UserProfile } from "@/types";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  setUser: (user: UserProfile | null) => void;
  updateProfile: (patch: {
    displayName?: string;
    about?: string;
    photoURL?: string;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  setUser: () => {},
  updateProfile: async () => {
    throw new Error("Not signed in");
  },
  logout: async () => {},
});

const AUTH_ME_KEY = ["auth", "me"] as const;

export const useAuthContext = (): AuthContextValue => useContext(AuthContext);

export const AuthContextProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();

  const { data: user = null, isLoading } = useQuery<UserProfile | null>({
    queryKey: AUTH_ME_KEY,
    staleTime: 5 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      const data = await apiRequest<{ user: UserProfile | null }>(
        "/api/auth/me"
      );
      return data.user;
    },
  });

  const setUser = useCallback(
    (nextUser: UserProfile | null) => {
      queryClient.setQueryData(AUTH_ME_KEY, nextUser);
    },
    [queryClient]
  );

  const updateProfile = useCallback(
    async (patch: {
      displayName?: string;
      about?: string;
      photoURL?: string;
    }) => {
      const data = await apiRequest<{ user: UserProfile }>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      queryClient.setQueryData(AUTH_ME_KEY, data.user);
      return data.user;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    await apiRequest<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
    });
    queryClient.setQueryData(AUTH_ME_KEY, null);
    queryClient.removeQueries({ queryKey: queryKeys.channels });
    queryClient.removeQueries({ queryKey: ["forum"] });
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{ user, loading: isLoading, setUser, updateProfile, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};
