import { invoke, isTauri } from "@tauri-apps/api/core";

export async function storeApiKey(provider: string, secret: string): Promise<void> {
  if (!isTauri()) throw new Error("Secure key storage is available in the Mellow AI desktop app.");
  await invoke("set_api_key", { provider, secret });
}

export async function removeApiKey(provider: string): Promise<void> {
  if (!isTauri()) throw new Error("Secure key storage is available in the Mellow AI desktop app.");
  await invoke("delete_api_key", { provider });
}
