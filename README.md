# Mellow AI

Mellow AI is a Windows desktop assistant. Chat runs locally through Ollama; the app does not ask users for API keys.

## Local chat setup

1. Install and open [Ollama for Windows](https://ollama.com/download/windows).
2. In PowerShell, download a small starter model:

   ```powershell
   ollama pull qwen2.5:1.5b
   ```

3. Open Mellow AI and choose the installed model in **Settings → Local AI**.

Ollama and its model are separate installs and are not bundled into the Mellow AI installer. Model speed and quality depend on the computer. Chat requests are sent to Ollama at `127.0.0.1` and are not routed to a cloud API by Mellow AI.

## Feature status

- Chat uses the selected local Ollama model and includes prior messages and custom instructions.
- Voice input and read aloud use the Windows WebView speech features; availability depends on Windows and WebView configuration.
- Search is not connected to a live search engine. The local model is told when Search or Research is selected that it has no web access.
- Image and video generation are not connected yet. The local option to explore is ComfyUI, which needs its own models and compatible graphics hardware. Video generation is especially demanding and may not run well on modest PCs.
- File attachments currently pass file names to chat; they do not upload or extract file contents.
- Plans, billing, connectors, app builder, and website builder remain local UI previews.

## Build on Windows

Install Node.js 22 or later, Rust stable, Visual Studio 2022 Build Tools with the **Desktop development with C++** workload, and WebView2 Runtime.

```powershell
npm ci
npm run tauri -- dev
```

Build the Windows installer:

```powershell
npm run tauri -- build --target x86_64-pc-windows-msvc
```

The NSIS setup executable and application executable are under `src-tauri/target/x86_64-pc-windows-msvc/release/`. The installer does not contain Ollama or model weights; users install those separately.
