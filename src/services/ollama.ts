import { invoke, isTauri } from "@tauri-apps/api/core";

export type OllamaInfo = { version: string; models: string[] };
export type OllamaMessage = { role: "user" | "assistant"; content: string };

export async function getOllamaInfo(): Promise<OllamaInfo> {
  if (!isTauri()) throw new Error("Local Ollama chat is available in the Windows desktop app.");
  return invoke<OllamaInfo>("ollama_info");
}

export async function askOllama(args: { model: string; messages: OllamaMessage[]; system?: string }): Promise<string> {
  if (!isTauri()) throw new Error("Local Ollama chat is available in the Windows desktop app.");
  return invoke<string>("ollama_chat", args);
}
