"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth.store";
import type { ApiSuccess, AuthResponse } from "@/types/auth";
import type { LoginFormValues, RegisterFormValues } from "@/validators/auth.schema";

export function useLogin() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: async (values: LoginFormValues) => {
      const { data } = await apiClient.post<ApiSuccess<AuthResponse>>("/auth/login", values);
      return data.data;
    },
    onSuccess: (data) => {
      setAuth(data.user, data.tokens);
      toast.success("Welcome back!");
      router.push("/dashboard");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

export function useRegister() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: async (values: RegisterFormValues) => {
      const { data } = await apiClient.post<ApiSuccess<AuthResponse>>("/auth/register", values);
      return data.data;
    },
    onSuccess: (data) => {
      setAuth(data.user, data.tokens);
      toast.success("Account created successfully");
      router.push("/dashboard");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

export function useLogout() {
  const router = useRouter();
  const clearAuth = useAuthStore((s) => s.clearAuth);

  return () => {
    clearAuth();
    router.push("/login");
  };
}
