import type { ClaimInspectionResponse, ResearchCard, SessionUser } from "@/types/domain";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    credentials: "include",
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message ?? "Request failed");
  }
  return data as T;
}

export const api = {
  auth: {
    me: () => request<{ user: SessionUser | null }>("/api/auth/me"),
    login: (email: string, password: string) =>
      request<{ user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    signup: (email: string, password: string, name?: string) =>
      request<{ user: SessionUser }>("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({ email, password, name }),
      }),
    logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  },
  workspaces: {
    list: () =>
      request<{
        workspaces: {
          id: string;
          name: string;
          slug: string | null;
          createdAt: string;
          _count: { documents: number; chats: number };
        }[];
      }>("/api/workspaces"),
    create: (name: string) =>
      request<{ workspace: { id: string; name: string } }>("/api/workspaces", {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    stats: (workspaceId: string) =>
      request<{ embeddingsIndexed: number }>(`/api/workspaces/${workspaceId}/stats`),
    documents: (workspaceId: string) =>
      request<{
        documents: {
          id: string;
          title: string;
          mimeType: string;
          status: string;
          createdAt: string;
        }[];
      }>(`/api/workspaces/${workspaceId}/documents`),
    uploadDocument: async (workspaceId: string, file: File) => {
      const init = await request<{
        documentId: string;
        uploadUrl: string;
      }>(`/api/workspaces/${workspaceId}/documents/upload`, {
        method: "POST",
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
        }),
      });

      if (init.uploadUrl.startsWith("/api/")) {
        await fetch(init.uploadUrl, {
          method: "PUT",
          body: file,
          credentials: "include",
        });
      } else {
        await fetch(init.uploadUrl, { method: "PUT", body: file });
        await request(`/api/documents/${init.documentId}/process`, { method: "POST" });
      }

      return init.documentId;
    },
    chats: (workspaceId: string) =>
      request<{ chats: { id: string; title: string | null; lastActivityAt: string }[] }>(
        `/api/workspaces/${workspaceId}/chats`,
      ),
    createChat: (workspaceId: string, title?: string) =>
      request<{ chat: { id: string; title: string | null } }>(
        `/api/workspaces/${workspaceId}/chats`,
        { method: "POST", body: JSON.stringify({ title }) },
      ),
    messages: (workspaceId: string, chatId: string) =>
      request<{
        messages: {
          id: string;
          role: string;
          content: string;
          researchCard: ResearchCard | null;
        }[];
      }>(`/api/workspaces/${workspaceId}/chats/${chatId}/messages`),
    sendMessage: (workspaceId: string, chatId: string, content: string) =>
      request<{ researchCard: ResearchCard | null }>(
        `/api/workspaces/${workspaceId}/chats/${chatId}/messages`,
        { method: "POST", body: JSON.stringify({ content }) },
      ),
  },
  claims: {
    inspection: (claimId: string) =>
      request<ClaimInspectionResponse>(`/api/claims/${claimId}/inspection`),
    updateStatus: (claimId: string, status: string, note?: string) =>
      request(`/api/claims/${claimId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, note }),
      }),
    addComment: (claimId: string, body: string) =>
      request(`/api/claims/${claimId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body }),
      }),
  },
};
