import type { ChatProvider, ChatRequest, ChatResult, MediaProvider, BuilderProvider } from "./types";

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export const mockChatProvider: ChatProvider = {
  id: "mock-chat",
  async generate(request: ChatRequest): Promise<ChatResult> {
    await wait(520);
    const prompt = request.prompt.trim();
    const lower = prompt.toLowerCase();
    if (request.deepResearch) {
      return { text: "## Research workspace ready\n\nDeep Research is part of the Pro plan and above. Upgrade your local demo plan in **Plans & pricing** to explore the research flow. Connect a chat API in **Settings → API connections** to run live research.", thinking: "Mapping the question into focused research steps…" };
    }
    if (lower.includes("artifact") || lower.includes("html") || lower.includes("website")) {
      return { text: "I can help shape that. Open the **Artifacts** panel to explore a live preview, or connect a provider in Settings to generate a complete result.\n\nFor now, this offline demo keeps your work on this device." };
    }
    const context = request.projectInstructions ? "\n\nI’ll keep your project guidance in mind for this conversation." : "";
    const web = request.webSearch ? "\n\n*Web search is switched on. Connect a search provider in Settings to add live, cited results.*" : "";
    const thinking = request.model.startsWith("reasoning") ? "I’m taking a moment to organize the main ideas and check the steps." : undefined;
    return { text: "I’m running in offline demo mode, so I can’t generate a live AI response yet. Add a provider key in **Settings → API connections** when you’re ready.\n\nIn the meantime, I can still help you explore Mellow AI’s chat, projects, plans, and local settings." + context + web, thinking };
  },
};

export const mockImageProvider: MediaProvider = { id: "mock-image", async generate() { throw new Error("Connect an image API to enable Image Studio."); } };
export const mockVideoProvider: MediaProvider = { id: "mock-video", async generate() { throw new Error("Connect a video API to enable Video Studio."); } };
export const mockAppBuilder: BuilderProvider = { id: "mock-app-builder", async generate() { throw new Error("Connect an app builder API to enable this feature."); } };
export const mockWebsiteBuilder: BuilderProvider = { id: "mock-website-builder", async generate() { throw new Error("Connect a website builder API to enable this feature."); } };
