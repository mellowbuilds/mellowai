# Mellow AI

Mellow AI is a Windows desktop assistant with a dark, rounded interface and a small offline demo provider. The repository is set up with Tauri 2, React 18, strict TypeScript, Vite, Tailwind, Zustand, SQLite, and Windows Credential Manager.

## What works in this first desktop build

- Chat history with local search, pin, archive, delete, export, and temporary chats.
- Projects with project instructions, model and plan selection, and a local plan comparison screen.
- Markdown, GFM tables, math, syntax-highlighted code, copy actions, feedback controls, and safe sandboxed HTML previews.
- File attachments, voice input, read aloud, web search and research controls, custom instructions, response style, themes, and memory settings.
- Connector and creative studio screens that clearly show which integrations are previews.
- A mock chat provider that works offline. Model API adapters are interfaces/placeholders; adding a key does not yet connect a live model.
- SQLite persistence for chats, projects, and app settings. Separate Chat, Audio, Image, Video, and Search API key slots save through Rust into Windows Credential Manager; live provider adapters still need provider details and wiring.
- Rounded-square icon exports at 16, 32, 48, 64, 128, 256, and 512 pixels, a multi-size ICO, and a small sparkle-only treatment at 16 and 32 pixels.

## Run on Windows

Install Node.js 22 or later, Rust stable, and Visual Studio 2022 Build Tools with the **Desktop development with C++** workload. The Tauri Windows setup also needs WebView2 Runtime.

```powershell
npm ci
npm run tauri -- dev
```

The browser version can be previewed with `npm run dev`; it uses browser local storage. The packaged desktop build uses SQLite.

## Checks

```powershell
npm run lint
npm run typecheck
npm test
npm run e2e
npm run build
```

## Build the Windows installer and executable

```powershell
npm run tauri -- build --target x86_64-pc-windows-msvc
```

The NSIS setup executable and the application executable are under `src-tauri/target/x86_64-pc-windows-msvc/release/`. The GitHub Actions workflow runs the same checks on Windows and uploads **Mellow AI Setup.exe** and **Mellow AI.exe** as an Actions artifact. The standalone executable expects the Microsoft Edge WebView2 Runtime to be available on Windows; the installer is the recommended installation path.

## Connecting providers later

The provider interfaces are in `src/services/providers`. Add a provider implementation for chat streaming, image generation, video generation, app generation, or website generation, then route the matching UI action through that adapter. Keep secret retrieval behind a Rust command and Windows Credential Manager; never write provider keys into SQLite, Zustand, or browser storage. `.env.example` lists endpoint placeholders for local development.

The pricing amounts are placeholders in `src/config/pricing.ts`. Billing is not connected. Connectors and the image, video, app, and website builder screens are UI previews.

## Porting

Most UI and provider interfaces are platform-neutral. SQLite is available through the Tauri SQL plugin. Replace the Windows Credential Manager implementation in `src-tauri/src/lib.rs` with an appropriate keychain backend per target, then review file access, voice APIs, window behavior, and packaging for macOS, Linux, iOS, or Android. Keep platform-specific capabilities behind service interfaces.
