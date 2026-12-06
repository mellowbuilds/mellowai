import { isTauri } from "@tauri-apps/api/core";
import Database from "@tauri-apps/plugin-sql";
import { getPersistedState, readBrowserState, useMellowStore } from "../store";
import type { PersistedState } from "../types";

let database: Database | null = null;
let saveTimer: number | undefined;

export async function initializeStorage(): Promise<void> {
  if (!isTauri()) {
    useMellowStore.getState().hydrate(readBrowserState());
    useMellowStore.subscribe((state) => {
      try { localStorage.setItem("mellow-ai-state", JSON.stringify(getPersistedState(state))); } catch { /* storage can be unavailable in private browsing */ }
    });
    return;
  }
  database = await Database.load("sqlite:mellow.db");
  await database.execute("CREATE TABLE IF NOT EXISTS chats (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL)");
  await database.execute("CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, data TEXT NOT NULL)");
  await database.execute("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
  const chats = await database.select<{ data: string }[]>("SELECT data FROM chats ORDER BY updated_at DESC");
  const projects = await database.select<{ data: string }[]>("SELECT data FROM projects");
  const settings = await database.select<{ key: string; value: string }[]>("SELECT key, value FROM settings");
  const values = Object.fromEntries(settings.map((item) => [item.key, item.value]));
  const parsed = (value: string | undefined): Partial<PersistedState> => {
    if (!value) return {};
    try { return JSON.parse(value) as Partial<PersistedState>; } catch { return {}; }
  };
  useMellowStore.getState().hydrate({
    ...parsed(values.app),
    chats: chats.map((row) => JSON.parse(row.data) as PersistedState["chats"][number]),
    projects: projects.map((row) => JSON.parse(row.data) as PersistedState["projects"][number]),
  });
  useMellowStore.subscribe((state) => {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => { void saveToSqlite(getPersistedState(state)); }, 300);
  });
}

async function saveToSqlite(state: PersistedState): Promise<void> {
  if (!database) return;
  try {
    await database.execute("DELETE FROM chats");
    for (const chat of state.chats) await database.execute("INSERT INTO chats (id, data, updated_at) VALUES ($1, $2, $3)", [chat.id, JSON.stringify(chat), chat.updatedAt]);
    await database.execute("DELETE FROM projects");
    for (const project of state.projects) await database.execute("INSERT INTO projects (id, data) VALUES ($1, $2)", [project.id, JSON.stringify(project)]);
    const appSettings = { plan: state.plan, preferences: state.preferences, activeModel: state.activeModel };
    await database.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ($1, $2)", ["app", JSON.stringify(appSettings)]);
  } catch (error) {
    console.error("Could not save local app data", error);
  }
}
