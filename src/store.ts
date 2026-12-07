import { create } from "zustand";
import type { Chat, Message, ModelId, PersistedState, Plan, Preferences, Project, Screen } from "./types";

const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();

const initialPersisted: PersistedState = {
  chats: [],
  projects: [],
  plan: "Free",
  activeModel: "mellow-free",
  preferences: { theme: "dark", memoryEnabled: true, instructions: "", responseStyle: "Normal", webSearch: false, ollamaModel: "qwen2.5:1.5b" },
};

type Store = PersistedState & {
  activeChatId: string | null;
  screen: Screen;
  artifactOpen: boolean;
  setScreen: (screen: Screen) => void;
  setPlan: (plan: Plan) => void;
  setModel: (model: ModelId) => void;
  setPreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  createChat: (projectId?: string, incognito?: boolean) => string;
  setActiveChat: (id: string | null) => void;
  addMessage: (chatId: string, message: Omit<Message, "id" | "createdAt">) => void;
  updateChat: (chatId: string, patch: Partial<Chat>) => void;
  deleteChat: (chatId: string) => void;
  createProject: (name: string) => void;
  updateProject: (projectId: string, patch: Partial<Project>) => void;
  deleteProject: (projectId: string) => void;
  setArtifactOpen: (open: boolean) => void;
  hydrate: (data: Partial<PersistedState>) => void;
  clearData: () => void;
};

export const useMellowStore = create<Store>((set) => ({
  ...initialPersisted,
  activeChatId: null,
  screen: "chat",
  artifactOpen: false,
  setScreen: (screen) => set({ screen }),
  setPlan: (plan) => set({ plan }),
  setModel: (activeModel) => set({ activeModel }),
  setPreference: (key, value) => set((state) => ({ preferences: { ...state.preferences, [key]: value } })),
  createChat: (projectId, incognito = false) => {
    const chat: Chat = { id: id(), title: "New chat", messages: [], pinned: false, archived: false, projectId, incognito, updatedAt: now() };
    if (!incognito) set((state) => ({ chats: [chat, ...state.chats] }));
    set({ activeChatId: chat.id, screen: "chat" });
    return chat.id;
  },
  setActiveChat: (activeChatId) => set({ activeChatId, screen: "chat" }),
  addMessage: (chatId, message) => {
    const newMessage: Message = { ...message, id: id(), createdAt: now() };
    set((state) => ({
      chats: state.chats.map((chat) => chat.id !== chatId ? chat : {
        ...chat,
        title: chat.messages.length === 0 && message.role === "user" ? message.content.slice(0, 48) || "New chat" : chat.title,
        messages: [...chat.messages, newMessage],
        updatedAt: now(),
      }),
    }));
    return newMessage.id;
  },
  updateChat: (chatId, patch) => set((state) => ({ chats: state.chats.map((chat) => chat.id === chatId ? { ...chat, ...patch } : chat) })),
  deleteChat: (chatId) => set((state) => ({ chats: state.chats.filter((chat) => chat.id !== chatId), activeChatId: state.activeChatId === chatId ? null : state.activeChatId })),
  createProject: (name) => set((state) => ({ projects: [{ id: id(), name, instructions: "", color: ["violet", "mint", "amber"][state.projects.length % 3], createdAt: now() }, ...state.projects] })),
  updateProject: (projectId, patch) => set((state) => ({ projects: state.projects.map((project) => project.id === projectId ? { ...project, ...patch } : project) })),
  deleteProject: (projectId) => set((state) => ({ projects: state.projects.filter((project) => project.id !== projectId), chats: state.chats.map((chat) => chat.projectId === projectId ? { ...chat, projectId: undefined } : chat) })),
  setArtifactOpen: (artifactOpen) => set({ artifactOpen }),
  hydrate: (data) => set((state) => ({ ...state, ...data })),
  clearData: () => set({ ...initialPersisted, activeChatId: null }),
}));

export function getPersistedState(state: Store): PersistedState {
  return { chats: state.chats, projects: state.projects, plan: state.plan, preferences: state.preferences, activeModel: state.activeModel };
}

export function readBrowserState(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem("mellow-ai-state");
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PersistedState;
    return { chats: parsed.chats ?? [], projects: parsed.projects ?? [], plan: parsed.plan ?? "Free", preferences: { ...initialPersisted.preferences, ...parsed.preferences, ollamaModel: parsed.preferences?.ollamaModel ?? initialPersisted.preferences.ollamaModel }, activeModel: parsed.activeModel ?? "mellow-free" };
  } catch {
    return {};
  }
}

export function persistBrowserState(state: Store): void {
  localStorage.setItem("mellow-ai-state", JSON.stringify(getPersistedState(state)));
}

export const emptyState = initialPersisted;
