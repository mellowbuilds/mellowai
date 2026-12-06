export type Plan = "Free" | "Pro" | "Max" | "Ultra";
export type Family = "Mellow 1.1" | "Reasoning 1.1";
export type ModelId = "mellow-free" | "mellow-pro" | "mellow-max" | "reasoning-free" | "reasoning-pro" | "reasoning-max";
export type Screen = "chat" | "projects" | "research" | "artifacts" | "plans" | "models" | "connectors" | "settings" | "studio";
export type Message = { id: string; role: "user" | "assistant"; content: string; model?: ModelId; createdAt: string; feedback?: "up" | "down" };
export type Chat = { id: string; title: string; messages: Message[]; pinned: boolean; archived: boolean; folderId?: string; projectId?: string; incognito: boolean; updatedAt: string };
export type Project = { id: string; name: string; instructions: string; color: string; createdAt: string };
export type Preferences = { theme: "dark" | "light" | "system"; memoryEnabled: boolean; instructions: string; responseStyle: string; webSearch: boolean };

export type PersistedState = {
  chats: Chat[];
  projects: Project[];
  plan: Plan;
  preferences: Preferences;
  activeModel: ModelId;
};
