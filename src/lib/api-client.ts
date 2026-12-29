export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiRequest<T>(
  input: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  });

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? ((await response.json()) as Record<string, unknown>) : null;

  if (!response.ok) {
    const message =
      (data && typeof data.error === "string" ? data.error : null) ??
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export async function apiUploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const result = await apiRequest<{ url: string }>("/api/upload", {
    method: "POST",
    body: formData,
  });
  return result.url;
}

export async function apiUploadMedia(
  file: File
): Promise<{ url: string; mediaType: "image" | "video" }> {
  const formData = new FormData();
  formData.append("file", file);
  const result = await apiRequest<{ url: string; mediaType: "image" | "video" }>(
    "/api/upload",
    {
      method: "POST",
      body: formData,
    }
  );
  return result;
}

export async function apiUploadEncryptedBlob(blob: Blob): Promise<string> {
  const formData = new FormData();
  formData.append("file", blob, "encrypted.bin");
  formData.append("encrypted", "1");
  const result = await apiRequest<{ url: string }>("/api/upload", {
    method: "POST",
    body: formData,
  });
  return result.url;
}
