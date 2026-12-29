"use client";

import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client";
import type { ContactSubmissionPayload } from "@/types";

export const useContactMutation = () => {
  return useMutation({
    mutationFn: (payload: ContactSubmissionPayload) =>
      apiRequest<{ id: string; ok: boolean }>("/api/contact", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  });
};
