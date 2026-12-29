"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client";
import { useAuthContext } from "@/config/AuthContext";
import { queryKeys } from "@/lib/query-keys";
import type { UserProfile } from "@/types";

interface LoginVars {
  email: string;
  password: string;
}

interface RegisterVars {
  displayName: string;
  email: string;
  password: string;
}

export const useLoginMutation = () => {
  const { setUser } = useAuthContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (vars: LoginVars) => {
      const data = await apiRequest<{ user: UserProfile }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(vars),
      });
      return data.user;
    },
    onSuccess: (user) => {
      setUser(user);
      void queryClient.invalidateQueries({ queryKey: queryKeys.channels });
    },
  });
};

export const useRegisterMutation = () => {
  const { setUser } = useAuthContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (vars: RegisterVars) => {
      const data = await apiRequest<{ user: UserProfile }>(
        "/api/auth/register",
        {
          method: "POST",
          body: JSON.stringify(vars),
        }
      );
      return data.user;
    },
    onSuccess: (user) => {
      setUser(user);
      void queryClient.invalidateQueries({ queryKey: queryKeys.channels });
    },
  });
};
