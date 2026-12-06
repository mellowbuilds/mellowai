import type { ModelId } from "../../types";

export type ChatRequest = { prompt: string; model: ModelId; webSearch: boolean; deepResearch: boolean; projectInstructions?: string };
export type ChatResult = { text: string; sources?: { title: string; url: string }[]; thinking?: string };
export interface ChatProvider { readonly id: string; generate(request: ChatRequest): Promise<ChatResult>; }
export interface MediaProvider { readonly id: string; generate(prompt: string): Promise<Blob>; }
export interface BuilderProvider { readonly id: string; generate(prompt: string): Promise<{ code: string; preview?: string }>; }
