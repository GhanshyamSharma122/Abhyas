import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMe, login, logout, register, updateMe } from '../api/auth';
import type { LoginInput, RegisterInput } from '../api/auth';
import { isUnauthenticated } from '../api/http';
import { clearUserSessions } from '../lib/storage';
import type { User, UserPatch } from '../types';

export const ME_QUERY_KEY = ['me'] as const;

/** Current user, or null when not logged in (401 on /auth/me means "logged out"). */
export function useMe() {
  return useQuery<User | null>({
    queryKey: ME_QUERY_KEY,
    queryFn: async () => {
      try {
        return await getMe();
      } catch (err) {
        if (isUnauthenticated(err)) return null;
        throw err;
      }
    },
    retry: false,
  });
}

export function useAuth() {
  const query = useMe();
  return {
    user: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

function dropOtherQueries(qc: ReturnType<typeof useQueryClient>): void {
  qc.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation<User, Error, LoginInput>({
    mutationFn: login,
    onSuccess: (user) => {
      dropOtherQueries(qc);
      qc.setQueryData(ME_QUERY_KEY, user);
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation<User, Error, RegisterInput>({
    mutationFn: register,
    onSuccess: (user) => {
      dropOtherQueries(qc);
      qc.setQueryData(ME_QUERY_KEY, user);
    },
  });
}

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation<User, Error, UserPatch>({
    mutationFn: updateMe,
    onSuccess: (user) => {
      qc.setQueryData(ME_QUERY_KEY, user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation<void, Error, void>({
    mutationFn: logout,
    onSettled: () => {
      const previous = qc.getQueryData<User | null>(ME_QUERY_KEY);
      if (previous?.id) clearUserSessions(previous.id);
      dropOtherQueries(qc);
      qc.setQueryData(ME_QUERY_KEY, null);
    },
  });
}
