import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeSanitize from "rehype-sanitize";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import {
  Activity, Archive, ArrowDownToLine, ArrowUp, AudioLines, BookOpen, Check, ChevronDown, CircleHelp,
  Code2, Command, Copy, FileText, FolderOpen, Github, Globe2, Image, LockKeyhole,
  MessageSquare, Mic, Monitor, Moon, MoreHorizontal, Pin, Plus, Search, Send, Settings, ShieldCheck,
  Sparkles, SquarePen, Sun, ThumbsDown, ThumbsUp, Trash2, UserRound, Volume2, WandSparkles, X,
} from "lucide-react";
import { planOrder, planRank, pricing } from "./config/pricing";
import { askOllama, getOllamaInfo, type OllamaInfo, type OllamaMessage } from "./services/ollama";
import { useMellowStore } from "./store";
import type { Chat, Family, ModelId, Plan, Project, Screen } from "./types";

const modelCatalog: { id: ModelId; family: Family; tier: "Free" | "Pro" | "Max"; description: string; reasoning?: boolean }[] = [
  { id: "mellow-free", family: "Ollama", tier: "Free", description: "Runs on this computer through Ollama" },
];

const nav: { id: Screen; label: string; icon: typeof MessageSquare }[] = [
  { id: "chat", label: "New chat", icon: SquarePen },
  { id: "projects", label: "Projects", icon: FolderOpen },
  { id: "research", label: "Deep Research", icon: BookOpen },
  { id: "artifacts", label: "Artifacts", icon: Code2 },
];

const otherNav: { id: Screen; label: string; icon: typeof MessageSquare }[] = [
  { id: "models", label: "Models", icon: Sparkles },
  { id: "studio", label: "Creative studio", icon: WandSparkles },
  { id: "connectors", label: "Connectors", icon: Globe2 },
];

type VoiceRecognition = {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
};
type VoiceRecognitionConstructor = new () => VoiceRecognition;

function IconButton({ label, children, onClick, className = "" }: { label: string; children: ReactNode; onClick: () => void; className?: string }) {
  return <button className={"icon-button " + className} type="button" aria-label={label} title={label} onClick={onClick}>{children}</button>;
}

function App() {
  const chats = useMellowStore((s) => s.chats);
  const projects = useMellowStore((s) => s.projects);
  const plan = useMellowStore((s) => s.plan);
  const preferences = useMellowStore((s) => s.preferences);
  const activeModel = useMellowStore((s) => s.activeModel);
  const activeChatId = useMellowStore((s) => s.activeChatId);
  const screen = useMellowStore((s) => s.screen);
  const artifactOpen = useMellowStore((s) => s.artifactOpen);
  const setScreen = useMellowStore((s) => s.setScreen);
  const setModel = useMellowStore((s) => s.setModel);
  const setPlan = useMellowStore((s) => s.setPlan);
  const setPreference = useMellowStore((s) => s.setPreference);
  const createChat = useMellowStore((s) => s.createChat);
  const addMessage = useMellowStore((s) => s.addMessage);
  const updateChat = useMellowStore((s) => s.updateChat);
  const deleteChat = useMellowStore((s) => s.deleteChat);
  const createProject = useMellowStore((s) => s.createProject);
  const updateProject = useMellowStore((s) => s.updateProject);
  const deleteProject = useMellowStore((s) => s.deleteProject);
  const setArtifactOpen = useMellowStore((s) => s.setArtifactOpen);
  const clearData = useMellowStore((s) => s.clearData);

  const [search, setSearch] = useState("");
  const [prompt, setPrompt] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [error, setError] = useState("");
  const [webSearch, setWebSearch] = useState(false);
  const [researchMode, setResearchMode] = useState(false);
  const [incognito, setIncognito] = useState(false);
  const [privateChat, setPrivateChat] = useState<Chat | null>(null);
  const [modelMenu, setModelMenu] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [projectModal, setProjectModal] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [settingsSection, setSettingsSection] = useState("General");
  const [attached, setAttached] = useState<string[]>([]);
  const [artifactCode, setArtifactCode] = useState("<!doctype html>\n<html>\n  <body style=\"font: 18px system-ui; padding: 48px; background: #f7f5f2; color: #222\">\n    <h1>A little space to think.</h1>\n    <p>Your artifact preview appears here.</p>\n  </body>\n</html>");
  const [snackbar, setSnackbar] = useState("");
  const [generating, setGenerating] = useState(false);
  const [isYearly, setIsYearly] = useState(false);
  const [ollamaInfo, setOllamaInfo] = useState<OllamaInfo | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const activeChat = privateChat?.id === activeChatId ? privateChat : chats.find((chat) => chat.id === activeChatId) ?? null;
  const model = modelCatalog.find((item) => item.id === activeModel) ?? modelCatalog[0];
  const currentProject = activeChat?.projectId ? projects.find((project) => project.id === activeChat.projectId) : null;
  const shownChats = useMemo(() => chats.filter((chat) => !chat.archived && chat.title.toLowerCase().includes(search.toLowerCase())), [chats, search]);
  const pinnedChats = shownChats.filter((chat) => chat.pinned);
  const recentChats = shownChats.filter((chat) => !chat.pinned);

  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme === "system"
      ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
      : preferences.theme;
  }, [preferences.theme]);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void getOllamaInfo().then((info) => { if (active) setOllamaInfo(info); }).catch(() => { if (active) setOllamaInfo(null); });
    };
    refresh();
    const timer = window.setInterval(refresh, 7000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setCommandOpen(true); }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "n") { event.preventDefault(); startChat(false); }
      if (event.key === "Escape") { setCommandOpen(false); setModelMenu(false); setProjectModal(false); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  useEffect(() => {
    if (!snackbar) return;
    const timer = window.setTimeout(() => setSnackbar(""), 2600);
    return () => window.clearTimeout(timer);
  }, [snackbar]);

  function startChat(privateMode = false, projectId?: string) {
    setIncognito(privateMode);
    const id = createChat(projectId, privateMode);
    if (privateMode) setPrivateChat({ id, title: "Temporary chat", messages: [], pinned: false, archived: false, projectId, incognito: true, updatedAt: new Date().toISOString() });
    else setPrivateChat(null);
    setScreen("chat");
    setPrompt("");
    setAttached([]);
    window.setTimeout(() => composerRef.current?.focus(), 80);
  }

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const text = prompt.trim();
    if ((!text && attached.length === 0) || generating) return;
    const id = activeChatId ?? createChat(undefined, incognito);
    const content = text + (attached.length ? "\n\n*Attached file names: " + attached.join(", ") + " (file contents are not sent yet)*" : "");
    setPrompt("");
    setAttached([]);
    setError("");
    setGenerating(true);
    if (incognito && privateChat?.id === id) {
      setPrivateChat({ ...privateChat, messages: [...privateChat.messages, { id: crypto.randomUUID(), role: "user", content, createdAt: new Date().toISOString() }], updatedAt: new Date().toISOString() });
    } else addMessage(id, { role: "user", content });
    try {
      setIsThinking(false);
      const previousMessages = (incognito ? privateChat?.messages : activeChat?.messages) ?? [];
      const messages: OllamaMessage[] = [...previousMessages, { role: "user", content }]
        .filter((message): message is OllamaMessage => message.role === "user" || message.role === "assistant")
        .map(({ role, content: messageContent }) => ({ role, content: messageContent }));
      const system = [
        preferences.instructions,
        currentProject?.instructions,
        webSearch || researchMode ? "You are running locally without live web search. Be clear when a request needs current internet information, and do not pretend you searched the web." : "",
      ].filter(Boolean).join("\n\n");
      const result = await askOllama({ model: preferences.ollamaModel || "qwen2.5:1.5b", messages, system });
      if (incognito && privateChat?.id === id) {
        setPrivateChat((current) => current?.id === id ? { ...current, messages: [...current.messages, { id: crypto.randomUUID(), role: "assistant", content: result, model: activeModel, createdAt: new Date().toISOString() }], updatedAt: new Date().toISOString() } : current);
      } else addMessage(id, { role: "assistant", content: result, model: activeModel });
      setResearchMode(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Ollama could not answer. Check that it is running and that a model is installed.");
    } finally {
      setIsThinking(false);
      setGenerating(false);
    }
  }

  function onComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); }
  }

  function toast(message: string) { setSnackbar(message); }

  function handleFiles(files: FileList | null) {
    if (!files) return;
    const names = Array.from(files).map((file) => file.name);
    setAttached((current) => [...current, ...names]);
    if (names.length) toast(names.length === 1 ? "File added to your message" : names.length + " files added");
  }

  function exportChat(kind: "md" | "json") {
    if (!activeChat) return;
    const body = kind === "json" ? JSON.stringify(activeChat, null, 2) : activeChat.messages.map((item) => (item.role === "user" ? "## You" : "## Mellow AI") + "\n\n" + item.content).join("\n\n---\n\n");
    const blob = new Blob([body], { type: kind === "json" ? "application/json" : "text/markdown" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = (activeChat.title || "mellow-chat").replace(/[^a-z0-9]+/gi, "-").toLowerCase() + "." + kind;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function handleMic() {
    const Speech = (window as Window & { SpeechRecognition?: VoiceRecognitionConstructor; webkitSpeechRecognition?: VoiceRecognitionConstructor }).SpeechRecognition
      ?? (window as Window & { webkitSpeechRecognition?: VoiceRecognitionConstructor }).webkitSpeechRecognition;
    if (!Speech) { toast("Voice input isn’t available on this device"); return; }
    const recognition = new Speech();
    recognition.lang = navigator.language;
    recognition.onresult = (event) => setPrompt((current) => current + event.results[0][0].transcript);
    recognition.onerror = () => toast("We couldn’t hear that. Please try again.");
    recognition.start();
  }

  function speak(text: string) {
    if (!("speechSynthesis" in window)) { toast("Read aloud isn’t available on this device"); return; }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  const pageTitle: Record<Screen, string> = { chat: activeChat?.title ?? "A calmer place to think", projects: "Projects", research: "Deep Research", artifacts: "Artifacts", plans: "Plans & pricing", models: "Local models", connectors: "Connectors", settings: "Settings", studio: "Creative studio" };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" type="button" onClick={() => setScreen("chat")} aria-label="Mellow AI home">
          <img src="/mellow-icon.png" alt="" /><span>Mellow <b>AI</b></span>
          <span className="brand-status" title={ollamaInfo ? "Ollama is connected" : "Ollama is not running"} />
        </button>
        <div className="sidebar-top-actions">
          <button className="sidebar-primary" type="button" onClick={() => startChat(false)}><SquarePen size={16} /><span>New chat</span><kbd>Ctrl N</kbd></button>
          <label className="search-box"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search chats" aria-label="Search chats" /><kbd>⌘ K</kbd></label>
        </div>
        <nav className="side-nav" aria-label="Main navigation">
          <div className="nav-label">WORKSPACE</div>
          {nav.slice(1).map((item) => <div className="nav-row" key={item.id}><button className={screen === item.id ? "nav-item active" : "nav-item"} type="button" onClick={() => setScreen(item.id)}><item.icon size={16} /><span>{item.label}</span></button>{item.id === "projects" && <button className="tiny-plus" type="button" aria-label="Create project" onClick={() => setProjectModal(true)}><Plus size={14} /></button>}</div>)}
          <div className="nav-label nav-label-gap">EXPLORE</div>
          {otherNav.map((item) => <button key={item.id} className={screen === item.id ? "nav-item active" : "nav-item"} type="button" onClick={() => setScreen(item.id)}><item.icon size={16} /><span>{item.label}</span></button>)}
        </nav>
        <div className="history-area">
          {pinnedChats.length > 0 && <><div className="nav-label history-label">PINNED</div>{pinnedChats.map((chat) => <ChatRow key={chat.id} chat={chat} active={activeChatId === chat.id} onOpen={() => { setPrivateChat(null); setIncognito(false); useMellowStore.getState().setActiveChat(chat.id); }} onRename={() => { const title = window.prompt("Rename conversation", chat.title); if (title?.trim()) updateChat(chat.id, { title: title.trim() }); }} onPin={() => updateChat(chat.id, { pinned: false })} onArchive={() => updateChat(chat.id, { archived: true })} onDelete={() => deleteChat(chat.id)} />)}</>}
          <div className="nav-label history-label">RECENT</div>
          {recentChats.length ? recentChats.slice(0, 30).map((chat) => <ChatRow key={chat.id} chat={chat} active={activeChatId === chat.id} onOpen={() => { setPrivateChat(null); setIncognito(false); useMellowStore.getState().setActiveChat(chat.id); }} onRename={() => { const title = window.prompt("Rename conversation", chat.title); if (title?.trim()) updateChat(chat.id, { title: title.trim() }); }} onPin={() => updateChat(chat.id, { pinned: true })} onArchive={() => updateChat(chat.id, { archived: true })} onDelete={() => deleteChat(chat.id)} />) : <div className="history-empty">Your chats will appear here.</div>}
          {chats.some((chat) => chat.archived) && <button className="archive-link" type="button" onClick={() => toast("Archived chats are safe in your local history")}>View archived <Archive size={13} /></button>}
        </div>
        <div className="sidebar-bottom">
          <button className="upgrade-card" type="button" onClick={() => setScreen("plans")}>
            <span className="upgrade-icon"><Sparkles size={15} /></span><span className="upgrade-copy"><b>Try Mellow Pro</b><small>More room for big ideas</small></span><ArrowUp size={14} />
          </button>
          <button className="profile-row" type="button" onClick={() => { setSettingsSection("Account"); setScreen("settings"); }}><span className="avatar">M</span><span className="profile-name"><b>My workspace</b><small>{plan} plan</small></span><MoreHorizontal size={17} /></button>
        </div>
      </aside>

      <main className={artifactOpen && screen === "chat" ? "main-area with-artifact" : "main-area"}>
        <header className="topbar">
          <div className="topbar-context"><span className="mobile-brand"><img src="/mellow-icon.png" alt="" /> Mellow AI</span><span className="breadcrumbs">{currentProject ? <><span>{currentProject.name}</span><span className="crumb-divider">/</span></> : null}{pageTitle[screen]}</span>{screen === "chat" && <span className="offline-pill"><span /> {ollamaInfo ? "Local AI ready" : "Ollama not running"}</span>}</div>
          <div className="topbar-actions">
            {screen === "chat" && activeChat && <div className="export-menu"><button className="text-action" type="button" onClick={() => exportChat("md")}><ArrowDownToLine size={15} /><span>Export</span></button><button className="export-json" type="button" onClick={() => exportChat("json")}>JSON</button><button className="export-json" type="button" onClick={() => window.print()}>PDF</button></div>}
            <IconButton label="Help" onClick={() => toast("Mellow AI is ready to explore") }><CircleHelp size={17} /></IconButton>
            <IconButton label="Settings" onClick={() => setScreen("settings")}><Settings size={17} /></IconButton>
          </div>
        </header>

        {screen === "chat" && <ChatView chat={activeChat} model={model} modelMenu={modelMenu} setModelMenu={setModelMenu} plan={plan} setModel={setModel} onUpgrade={() => setScreen("plans")} onSend={sendMessage} onKeyDown={onComposerKey} prompt={prompt} setPrompt={setPrompt} composerRef={composerRef} fileRef={fileRef} onFiles={handleFiles} attached={attached} removeAttachment={(name) => setAttached((items) => items.filter((item) => item !== name))} onMic={() => void handleMic()} onSpeak={speak} onRetry={() => void sendMessage()} generating={generating} isThinking={isThinking} error={error} webSearch={webSearch} setWebSearch={setWebSearch} researchMode={researchMode} setResearchMode={setResearchMode} incognito={incognito} toggleIncognito={() => { if (incognito) { setIncognito(false); setPrivateChat(null); startChat(false); } else startChat(true); }} onFeedback={(messageId, feedback) => { if (activeChat) updateChat(activeChat.id, { messages: activeChat.messages.map((message) => message.id === messageId ? { ...message, feedback } : message) }); }} onEdit={(text) => { setPrompt(text); composerRef.current?.focus(); }} onArtifact={() => setArtifactOpen(!artifactOpen)} toast={toast} />}
        {screen === "projects" && <ProjectsView projects={projects} chats={chats} onCreate={() => setProjectModal(true)} onOpen={(project) => { setSelectedProject(project); setSettingsSection("Project"); }} onStart={(projectId) => startChat(false, projectId)} />}
        {screen === "research" && <ResearchView onStart={() => { setResearchMode(true); setScreen("chat"); window.setTimeout(() => composerRef.current?.focus(), 80); }} plan={plan} onUpgrade={() => setScreen("plans")} />}
        {screen === "artifacts" && <ArtifactsView code={artifactCode} setCode={setArtifactCode} />}
        {screen === "models" && <ModelsView info={ollamaInfo} />}
        {screen === "plans" && <PlansView plan={plan} setPlan={(value) => { setPlan(value); toast("You’re now exploring the " + value + " plan"); }} isYearly={isYearly} setIsYearly={setIsYearly} />}
        {screen === "connectors" && <ConnectorsView />}
        {screen === "studio" && <StudioView onSettings={() => { setSettingsSection("Local AI"); setScreen("settings"); }} />}
        {screen === "settings" && <SettingsView section={settingsSection} setSection={setSettingsSection} plan={plan} setPlan={setPlan} preferences={preferences} setPreference={setPreference} onClear={() => { if (window.confirm("Delete all local chats, projects, and settings?")) { clearData(); setPrivateChat(null); toast("Local data cleared"); } }} toast={toast} selectedProject={selectedProject} updateProject={updateProject} deleteProject={(id) => { deleteProject(id); setSelectedProject(null); setScreen("projects"); }} />}
      </main>

      {artifactOpen && screen === "chat" && <aside className="artifact-drawer"><div className="artifact-head"><div><div className="eyebrow">LIVE PREVIEW</div><b>Untitled artifact</b></div><div className="artifact-head-actions"><IconButton label="Copy code" onClick={() => { void navigator.clipboard.writeText(artifactCode); toast("Code copied"); }}><Copy size={15} /></IconButton><IconButton label="Close artifact panel" onClick={() => setArtifactOpen(false)}><X size={16} /></IconButton></div></div><iframe className="artifact-frame" sandbox="" title="Safe artifact preview" srcDoc={artifactCode} /><div className="artifact-foot"><span>Sandboxed preview</span><button type="button" onClick={() => { const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([artifactCode], { type: "text/html" })); link.download = "mellow-artifact.html"; link.click(); URL.revokeObjectURL(link.href); }}>Download HTML</button></div></aside>}

      {projectModal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setProjectModal(false); }}><form className="modal-card" onSubmit={(event) => { event.preventDefault(); if (!projectName.trim()) return; createProject(projectName.trim()); setProjectName(""); setProjectModal(false); toast("Project created"); }}><div className="modal-header"><div><div className="eyebrow">NEW WORKSPACE</div><h2>Create a project</h2></div><IconButton label="Close" onClick={() => setProjectModal(false)}><X size={17} /></IconButton></div><p>Keep related chats and instructions together.</p><label className="field-label">Project name<input autoFocus value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. Summer reading" maxLength={60} /></label><div className="modal-actions"><button type="button" className="button-quiet" onClick={() => setProjectModal(false)}>Cancel</button><button className="button-primary" disabled={!projectName.trim()}>Create project</button></div></form></div>}

      {commandOpen && <div className="modal-backdrop command-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommandOpen(false); }}><div className="command-card"><label className="command-search"><Command size={18} /><input autoFocus placeholder="Search or jump to…" value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} /><kbd>ESC</kbd></label><div className="command-items">{[
        ["New chat", () => { startChat(false); setCommandOpen(false); }], ["Projects", () => { setScreen("projects"); setCommandOpen(false); }], ["Deep Research", () => { setScreen("research"); setCommandOpen(false); }], ["Plans & pricing", () => { setScreen("plans"); setCommandOpen(false); }], ["Settings", () => { setScreen("settings"); setCommandOpen(false); }], ["Temporary chat", () => { startChat(true); setCommandOpen(false); }],
      ].filter(([label]) => String(label).toLowerCase().includes(commandQuery.toLowerCase())).map(([label, action]) => <button key={String(label)} type="button" onClick={action as () => void}><Sparkles size={15} />{String(label)}<ArrowUp size={13} /></button>)}</div><div className="command-footer">Mellow AI <span>Navigate with your keyboard</span></div></div></div>}
      {snackbar && <div className="snackbar" role="status"><Check size={15} />{snackbar}</div>}
    </div>
  );
}

function ChatRow({ chat, active, onOpen, onRename, onPin, onArchive, onDelete }: { chat: Chat; active: boolean; onOpen: () => void; onRename: () => void; onPin: () => void; onArchive: () => void; onDelete: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return <div className={active ? "chat-row active" : "chat-row"}><button type="button" className="chat-row-open" onClick={onOpen}><MessageSquare size={14} /><span>{chat.title}</span>{chat.pinned && <Pin size={12} />}</button><button className="row-menu-button" type="button" aria-label="Conversation options" onClick={() => setMenuOpen((value) => !value)}><MoreHorizontal size={15} /></button>{menuOpen && <div className="row-menu"><button type="button" onClick={() => { onRename(); setMenuOpen(false); }}><SquarePen size={13} />Rename</button><button type="button" onClick={() => { onPin(); setMenuOpen(false); }}><Pin size={13} />{chat.pinned ? "Unpin" : "Pin"}</button><button type="button" onClick={() => { onArchive(); setMenuOpen(false); }}><Archive size={13} />Archive</button><button type="button" onClick={() => { onDelete(); setMenuOpen(false); }}><Trash2 size={13} />Delete</button></div>}</div>;
}

type ChatViewProps = {
  chat: Chat | null; model: (typeof modelCatalog)[number]; modelMenu: boolean; setModelMenu: (open: boolean) => void; plan: Plan; setModel: (id: ModelId) => void; onUpgrade: () => void;
  onSend: (event?: FormEvent) => Promise<void>; onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void; prompt: string; setPrompt: (value: string) => void; composerRef: RefObject<HTMLTextAreaElement>; fileRef: RefObject<HTMLInputElement>;
  onFiles: (files: FileList | null) => void; attached: string[]; removeAttachment: (name: string) => void; onMic: () => void; onSpeak: (text: string) => void; onRetry: () => void; generating: boolean; isThinking: boolean; error: string;
  webSearch: boolean; setWebSearch: (value: boolean) => void; researchMode: boolean; setResearchMode: (value: boolean) => void; incognito: boolean; toggleIncognito: () => void; onFeedback: (messageId: string, value: "up" | "down") => void; onEdit: (text: string) => void; onArtifact: () => void; toast: (message: string) => void;
};

function ChatView(props: ChatViewProps) {
  const localModel = useMellowStore((state) => state.preferences.ollamaModel);
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [props.chat?.messages.length, props.generating]);
  const messages = props.chat?.messages ?? [];
  return <div className="chat-layout"><div className="chat-scroll" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); props.onFiles(event.dataTransfer.files); }}>
    {!messages.length ? <div className="welcome-wrap"><div className="welcome-orbit"><img src="/mellow-icon.png" alt="" /></div><div className="welcome-eyebrow"><span /> A little more room to think</div><h1>What’s on your mind?</h1><p className="welcome-subtitle">Bring a question, a half-formed idea, or just a place to start.</p><div className="suggestion-grid"><button type="button" onClick={() => props.setPrompt("Help me make a plan for this week") }><span className="suggestion-icon lavender"><Activity size={17} /></span><span><b>Make a gentle plan</b><small>Find a rhythm for your week</small></span><ArrowUp size={14} /></button><button type="button" onClick={() => props.setPrompt("Help me understand a tricky idea") }><span className="suggestion-icon sage"><Sparkles size={17} /></span><span><b>Untangle an idea</b><small>Make something complex clearer</small></span><ArrowUp size={14} /></button><button type="button" onClick={() => props.setPrompt("Help me write a thoughtful note") }><span className="suggestion-icon peach"><FileText size={17} /></span><span><b>Find the right words</b><small>Start with a blank page</small></span><ArrowUp size={14} /></button></div><div className="welcome-note"><ShieldCheck size={14} /> Chat history stays on this device.</div></div> : <div className="message-list">{messages.map((message, index) => <article className={message.role === "user" ? "message user-message" : "message assistant-message"} key={message.id}><div className="message-avatar">{message.role === "user" ? <span className="avatar small-avatar">M</span> : <img src="/mellow-icon.png" alt="" />}</div><div className="message-content"><div className="message-author">{message.role === "user" ? "You" : "Mellow AI"}{message.role === "assistant" && message.model && <span className="message-model">{modelCatalog.find((item) => item.id === message.model)?.family} · {modelCatalog.find((item) => item.id === message.model)?.tier}</span>}</div><div className="markdown-body"><Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeSanitize, rehypeKatex, rehypeHighlight]}>{message.content}</Markdown></div><div className="message-actions">{message.role === "assistant" ? <><button type="button" aria-label="Copy response" onClick={() => { void navigator.clipboard.writeText(message.content); props.toast("Copied to clipboard"); }}><Copy size={13} /></button><button type="button" aria-label="Read response aloud" onClick={() => props.onSpeak(message.content)}><Volume2 size={13} /></button><button type="button" aria-label="Helpful" className={message.feedback === "up" ? "selected" : ""} onClick={() => props.onFeedback(message.id, "up")}><ThumbsUp size={13} /></button><button type="button" aria-label="Not helpful" className={message.feedback === "down" ? "selected" : ""} onClick={() => props.onFeedback(message.id, "down")}><ThumbsDown size={13} /></button>{index === messages.length - 1 && <button type="button" onClick={() => props.onEdit(messages[index - 1]?.content ?? "")}><SquarePen size={13} /> Edit prompt</button>}</> : <button type="button" onClick={() => props.onEdit(message.content)}><SquarePen size={13} /> Edit</button>}</div></div></article>)}</div>}
    {props.isThinking && <div className="thinking-panel"><div className="thinking-indicator"><span /><span /><span /></div><div><b>Thinking…</b><small>Taking a moment to work through this carefully</small></div><ChevronDown size={15} /></div>}
    {props.generating && !props.isThinking && <div className="typing-status"><span /><span /><span /> Mellow is gathering its thoughts…</div>}
    {props.error && <div className="error-banner" role="alert">{props.error}<button type="button" onClick={props.onRetry}>Try again</button></div>}
    <div ref={bottomRef} />
  </div><div className="composer-area"><form className="composer-card" onSubmit={(event) => { void props.onSend(event); }}><textarea ref={props.composerRef} value={props.prompt} onChange={(event) => props.setPrompt(event.target.value)} onKeyDown={props.onKeyDown} placeholder={props.researchMode ? "What would you like to research?" : props.incognito ? "Start a temporary chat…" : "Ask anything, or just start with a thought…"} rows={2} aria-label="Message Mellow AI" />{props.attached.length > 0 && <div className="attachment-chips">{props.attached.map((name, index) => <span key={name + index}><FileText size={13} />{name}<button type="button" aria-label={"Remove " + name} onClick={() => props.removeAttachment(name)}><X size={12} /></button></span>)}</div>}<div className="composer-toolbar"><div className="composer-tools"><button className="tool-add" type="button" aria-label="Attach files" title="Attach files" onClick={() => props.fileRef.current?.click()}><Plus size={17} /></button><input ref={props.fileRef} className="visually-hidden" type="file" multiple accept=".pdf,.docx,.txt,.csv,.png,.jpg,.jpeg,.webp" onChange={(event) => { props.onFiles(event.target.files); event.currentTarget.value = ""; }} /><div className="model-select-wrap"><button className={props.modelMenu ? "model-select open" : "model-select"} type="button" onClick={() => props.setModelMenu(!props.modelMenu)}><span className="model-spark"><Sparkles size={14} /></span>{localModel}<ChevronDown size={13} /></button>{props.modelMenu && <div className="model-menu"><div className="model-menu-title">Local Ollama model</div><div className="model-option current"><span><b>{localModel}</b><small>Change this in Settings → Local AI</small></span><Check size={15} /></div></div>}</div><button className={props.webSearch ? "tool-toggle selected" : "tool-toggle"} type="button" onClick={() => props.setWebSearch(!props.webSearch)}><Globe2 size={14} />Search</button><button className={props.researchMode ? "tool-toggle selected" : "tool-toggle"} type="button" onClick={() => { const next = !props.researchMode; props.setResearchMode(next); if (next && planRank[props.plan] < planRank.Pro) props.onUpgrade(); }}><BookOpen size={14} />Research</button><button className="tool-icon" type="button" aria-label={props.incognito ? "End temporary chat" : "Start temporary chat"} title={props.incognito ? "Temporary chat is on" : "Temporary chat"} onClick={props.toggleIncognito}><ShieldCheck size={15} /></button></div><div className="composer-send-tools"><button className="tool-icon" type="button" aria-label="Voice input" title="Voice input" onClick={props.onMic}><Mic size={15} /></button><button className="send-button" type="submit" aria-label="Send message" disabled={props.generating || (!props.prompt.trim() && props.attached.length === 0)}><Send size={15} /></button></div></div></form><div className="composer-footnote">{props.incognito ? "Temporary chats aren’t saved to your history." : "Mellow AI can make mistakes. Take a moment to check important details."} <button type="button" onClick={props.onArtifact}><Code2 size={12} /> Artifacts</button></div></div></div>;
}

function ProjectsView({ projects, chats, onCreate, onOpen, onStart }: { projects: Project[]; chats: Chat[]; onCreate: () => void; onOpen: (project: Project) => void; onStart: (projectId: string) => void }) {
  return <div className="page-scroll"><div className="page-container"><div className="page-heading"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Projects</h1><p>Keep related conversations and ideas in one quiet place.</p></div><button className="button-primary" type="button" onClick={onCreate}><Plus size={16} /> New project</button></div>{projects.length ? <div className="project-grid">{projects.map((project) => { const count = chats.filter((chat) => chat.projectId === project.id).length; return <article className="project-card" key={project.id}><div className={"project-symbol " + project.color}><FolderOpen size={18} /></div><h3>{project.name}</h3><p>{project.instructions || "A shared space for chats, files, and custom guidance."}</p><div className="project-card-foot"><span>{count} {count === 1 ? "conversation" : "conversations"}</span><div><button type="button" onClick={() => onStart(project.id)} aria-label="Start chat in project"><Plus size={15} /> Chat</button><button type="button" onClick={() => onOpen(project)} aria-label="Project settings"><Settings size={15} /></button></div></div></article>; })}</div> : <div className="empty-card"><div className="empty-symbol"><FolderOpen size={22} /></div><h2>A space for each kind of work</h2><p>Group chats and add your own instructions to help Mellow stay on track.</p><button className="button-primary" type="button" onClick={onCreate}><Plus size={15} /> Create your first project</button></div>}</div></div>;
}

function ResearchView({ onStart, plan, onUpgrade }: { onStart: () => void; plan: Plan; onUpgrade: () => void }) {
  return <div className="page-scroll"><div className="research-hero"><div className="research-mark"><BookOpen size={23} /></div><div className="eyebrow">GO A LITTLE DEEPER</div><h1>Deep Research</h1><p>Follow a question across sources, then bring the pieces together in a clear report.</p><div className="research-steps"><div><span>01</span><b>Set a direction</b><small>Start with a question worth exploring</small></div><div><span>02</span><b>Follow the trail</b><small>See the research unfold step by step</small></div><div><span>03</span><b>Bring it together</b><small>Get a report with source links</small></div></div><div className="research-action">{planRank[plan] < planRank.Pro ? <button className="button-primary" type="button" onClick={onUpgrade}>Explore with Mellow Pro <Sparkles size={15} /></button> : <button className="button-primary" type="button" onClick={onStart}>Start a research question <ArrowUp size={15} /></button>}<span>Available on Pro and above</span></div></div></div>;
}

function ArtifactsView({ code, setCode }: { code: string; setCode: (code: string) => void }) {
  return <div className="page-scroll"><div className="page-container"><div className="page-heading"><div><div className="eyebrow">MAKE AN IDEA TANGIBLE</div><h1>Artifacts</h1><p>Draft code, pages, and diagrams alongside your conversation.</p></div><button className="button-quiet" type="button" onClick={() => setCode("<!doctype html>\n<html><body style=\"font: 18px system-ui; padding: 48px\"><h1>A calmer place to think.</h1><p>Your next idea starts here.</p></body></html>")}><Plus size={15} /> New artifact</button></div><div className="artifact-workspace"><div className="artifact-editor"><div className="editor-title"><Code2 size={15} /> index.html <span>HTML</span></div><textarea spellCheck={false} aria-label="Artifact HTML source" value={code} onChange={(event) => setCode(event.target.value)} /></div><div className="artifact-preview"><div className="preview-title"><span><span className="preview-dot" />Live preview</span><span className="preview-safe"><ShieldCheck size={12} /> Sandboxed</span></div><iframe sandbox="" title="Artifact preview" srcDoc={code} /></div></div><div className="artifact-note"><LockKeyhole size={14} /> Preview runs in a sandboxed frame. Ask Ollama in chat to draft code, then paste it here to preview.</div></div></div>;
}

function ModelsView({ info }: { info: OllamaInfo | null }) {
  return <div className="page-scroll"><div className="page-container"><div className="page-heading"><div><div className="eyebrow">RUNNING ON YOUR COMPUTER</div><h1>Local models</h1><p>Mellow uses models installed in Ollama. No API key or subscription is needed.</p></div><span className="coming-chip">{info ? "Ollama ready" : "Setup needed"}</span></div>{info?.models.length ? <section className="settings-section"><h2>Installed in Ollama</h2><div className="model-card-grid">{info.models.map((name) => <article className="model-card" key={name}><div className="model-card-top"><span className="model-spark"><Sparkles size={15} /></span><span className="tier-label">Local</span></div><h3>{name}</h3><p>Runs on this PC through Ollama.</p></article>)}</div></section> : <section className="settings-section"><h2>Get started</h2><p>Install Ollama, open it, then run <code>ollama pull qwen2.5:1.5b</code> in PowerShell. Return to Settings → Local AI to select the installed model.</p><a className="button-quiet" href="https://ollama.com/download/windows" target="_blank" rel="noreferrer">Download Ollama for Windows</a></section>}</div></div>;
}

function PlansView({ plan, setPlan, isYearly, setIsYearly }: { plan: Plan; setPlan: (value: Plan) => void; isYearly: boolean; setIsYearly: (value: boolean) => void }) {
  const features = ["Models", "Daily messages", "Context size", "File upload size", "Projects", "Web search", "Deep Research", "Artifacts", "Memory", "Voice", "Image generation", "Video generation", "App builder", "Website builder", "Connectors", "Support", "Early access"];
  const values: Record<string, string[]> = {
    Models: ["Free tiers", "Free + Pro", "Free + Pro + Max", "All models"], "Daily messages": ["Limited", "About 5× Free", "About 5× Pro", "Highest limits"], "Context size": ["Standard", "Expanded", "Large", "Longest"], "File upload size": ["Basic", "Larger", "Larger", "Largest"], Projects: ["Up to 5", "Unlimited", "Unlimited", "Unlimited"], "Web search": ["—", "✓", "✓", "✓"], "Deep Research": ["—", "✓", "✓", "✓"], Artifacts: ["—", "✓", "✓", "✓"], Memory: ["Limited", "Expanded", "Extended", "Full"], Voice: ["✓", "✓", "✓", "✓"], "Image generation": ["Coming soon", "Coming soon", "Early access", "First access"], "Video generation": ["—", "—", "Early access", "First access"], "App builder": ["—", "—", "Early access", "First access"], "Website builder": ["—", "—", "Early access", "First access"], Connectors: ["—", "UI preview", "UI preview", "UI preview"], Support: ["Community", "Priority", "Priority", "Premium"], "Early access": ["—", "—", "✓", "First access"],
  };
  return <div className="page-scroll"><div className="pricing-page"><div className="pricing-heading"><div className="eyebrow">ROOM TO GROW</div><h1>Find your flow.</h1><p>Choose a plan that gives your ideas the space they need.</p><div className="billing-toggle"><button className={!isYearly ? "selected" : ""} type="button" onClick={() => setIsYearly(false)}>Monthly</button><button className={isYearly ? "selected" : ""} type="button" onClick={() => setIsYearly(true)}>Yearly <span>Save 17%</span></button></div></div><div className="plan-grid">{planOrder.map((item) => <article className={item === "Pro" ? "plan-card popular" : "plan-card"} key={item}>{item === "Pro" && <div className="popular-ribbon">MOST POPULAR</div>}<div className="plan-card-top"><h2>{item}</h2>{item === plan && <span className="current-plan-tag">Your plan</span>}</div><p>{pricing[item].description}</p><div className="price"><b>{pricing[item].monthly === 0 ? "Free" : "$" + (isYearly ? pricing[item].yearly : pricing[item].monthly)}</b>{pricing[item].monthly > 0 && <span>/ month</span>}</div>{pricing[item].monthly > 0 && <small className="billing-caption">{isYearly ? "billed yearly" : "billed monthly"}</small>}<button className={item === plan ? "button-quiet full-width" : "button-primary full-width"} type="button" onClick={() => setPlan(item)}>{item === plan ? "Current plan" : item === "Free" ? "Switch to Free" : "Explore " + item}</button><div className="plan-includes">{["Thoughtful AI models", "Secure local chat history", item === "Free" ? "A place to get started" : "More room to explore"].map((feature) => <span key={feature}><Check size={13} />{feature}</span>)}</div></article>)}</div><section className="comparison-section"><div className="comparison-title"><div><div className="eyebrow">SIDE BY SIDE</div><h2>Plan comparison</h2></div><span>Pricing is a local demo placeholder</span></div><div className="table-wrap"><table className="comparison-table"><thead><tr><th>What’s included</th>{planOrder.map((item) => <th key={item}>{item}{item === "Pro" && <small>Most popular</small>}</th>)}</tr></thead><tbody>{features.map((feature) => <tr key={feature}><td>{feature}</td>{values[feature].map((value, index) => <td key={planOrder[index]} className={value === "✓" ? "check-cell" : ""}>{value}</td>)}</tr>)}</tbody></table></div></section></div></div>;
}

function ConnectorsView() {
  const items = [{ name: "GitHub", detail: "Bring code and issues into your conversations.", icon: Github }, { name: "Google Drive", detail: "Find and reference your documents.", icon: FolderOpen }, { name: "Google Calendar", detail: "Keep plans and schedules in view.", icon: Activity }, { name: "Notion", detail: "Connect your notes and team knowledge.", icon: FileText }];
  return <div className="page-scroll"><div className="page-container"><div className="page-heading"><div><div className="eyebrow">YOUR TOOLS, TOGETHER</div><h1>Connectors</h1><p>Bring the places you work into the conversation.</p></div><span className="coming-chip">UI preview</span></div><div className="connector-grid">{items.map(({ name, detail, icon: Icon }) => <article className="connector-card" key={name}><div className="connector-icon"><Icon size={18} /></div><h3>{name}</h3><p>{detail}</p><button className="button-quiet" type="button" onClick={() => window.alert(name + " connector is coming soon.")}>Coming soon</button></article>)}</div><div className="connector-note"><ShieldCheck size={15} /> Connectors are a preview. No accounts are linked in this version.</div></div></div>;
}

function StudioView({ onSettings }: { onSettings: () => void }) {
  const tiles = [{ name: "Image Studio", detail: "ComfyUI is a local option for images, but generation is not connected here yet and may be slow without a dedicated graphics card.", icon: Image }, { name: "Video Studio", detail: "Video generation is not connected yet and usually needs a powerful graphics card; it may not be practical on this PC.", icon: AudioLines }, { name: "App Builder", detail: "A local code-generation workflow is not connected yet.", icon: Code2 }, { name: "Website Builder", detail: "A local website-generation workflow is not connected yet.", icon: Globe2 }];
  return <div className="page-scroll"><div className="page-container"><div className="page-heading"><div><div className="eyebrow">A CANVAS FOR WHAT’S NEXT</div><h1>Creative studio</h1><p>These tools need separate local models and workflows.</p></div><span className="coming-chip">Setup needed</span></div><div className="studio-grid">{tiles.map(({ name, detail, icon: Icon }) => <article className="studio-tile" key={name}><span className="studio-icon"><Icon size={20} /></span><span className="studio-coming">LOCAL SETUP</span><b>{name}</b><small>{detail}</small></article>)}</div><div className="studio-connect"><div><b>No API key fields</b><span>Ollama handles chat. Image and video need other local software and are not connected yet.</span></div><button className="button-quiet" type="button" onClick={onSettings}>Local AI setup</button></div></div></div>;
}

const settingsLinks = ["General", "Appearance", "Account", "Memory", "Custom instructions", "Local AI", "Data & privacy", "About"];

function SettingsView({ section, setSection, plan, setPlan, preferences, setPreference, onClear, toast, selectedProject, updateProject, deleteProject }: { section: string; setSection: (section: string) => void; plan: Plan; setPlan: (plan: Plan) => void; preferences: ReturnType<typeof useMellowStore.getState>["preferences"]; setPreference: <K extends keyof typeof preferences>(key: K, value: typeof preferences[K]) => void; onClear: () => void; toast: (message: string) => void; selectedProject: Project | null; updateProject: (id: string, patch: Partial<Project>) => void; deleteProject: (id: string) => void }) {
  const [language, setLanguage] = useState("English");
  const [localInfo, setLocalInfo] = useState<OllamaInfo | null>(null);
  const [localError, setLocalError] = useState("");
  const [checkingLocal, setCheckingLocal] = useState(false);
  const refreshLocal = () => {
    setCheckingLocal(true);
    void getOllamaInfo().then((info) => { setLocalInfo(info); setLocalError(""); }).catch((error) => { setLocalInfo(null); setLocalError(error instanceof Error ? error.message : "Could not connect to Ollama."); }).finally(() => setCheckingLocal(false));
  };
  useEffect(() => {
    if (section !== "Local AI") return;
    let active = true;
    setCheckingLocal(true);
    void getOllamaInfo().then((info) => { if (active) { setLocalInfo(info); setLocalError(""); } }).catch((error) => { if (active) { setLocalInfo(null); setLocalError(error instanceof Error ? error.message : "Could not connect to Ollama."); } }).finally(() => { if (active) setCheckingLocal(false); });
    return () => { active = false; };
  }, [section]);
  const allSections = selectedProject ? ["Project", ...settingsLinks] : settingsLinks;
  return <div className="settings-layout"><nav className="settings-nav"><div className="eyebrow">PREFERENCES</div>{allSections.map((item) => <button className={section === item ? "settings-nav-item active" : "settings-nav-item"} type="button" key={item} onClick={() => setSection(item)}>{item}</button>)}</nav><div className="settings-content"><div className="settings-title"><div className="eyebrow">SETTINGS</div><h1>{section}</h1></div>
    {(section === "General" || section === "Account") && <section className="settings-section"><h2>Account & plan</h2><p>Your local workspace is ready to use.</p><div className="account-card"><div className="account-avatar"><UserRound size={18} /></div><div><b>My workspace</b><small>Local account · {plan} plan</small></div><button className="button-quiet" type="button" onClick={() => setSection("Account")}>Manage</button></div><div className="plan-setting-row"><div><b>Current plan</b><small>Plan selection is stored on this device while billing is offline.</small></div><select value={plan} onChange={(event) => setPlan(event.target.value as Plan)} aria-label="Current plan">{planOrder.map((item) => <option key={item}>{item}</option>)}</select></div></section>}
    {(section === "General" || section === "Appearance") && <section className="settings-section"><h2>Appearance</h2><p>Choose a look that feels comfortable.</p><div className="theme-choices">{([{ id: "dark", label: "Dark", icon: Moon }, { id: "light", label: "Light", icon: Sun }, { id: "system", label: "System", icon: Monitor }] as const).map(({ id, label, icon: Icon }) => <button className={preferences.theme === id ? "theme-choice selected" : "theme-choice"} type="button" key={id} onClick={() => setPreference("theme", id)}><Icon size={17} /><span>{label}</span>{preferences.theme === id && <Check size={14} />}</button>)}</div><div className="setting-line"><div><b>Language</b><small>Choose the language used across the app.</small></div><select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Language"><option>English</option><option>Español</option><option>Français</option><option>Deutsch</option></select></div></section>}
    {(section === "General" || section === "Memory") && <section className="settings-section"><h2>Memory</h2><p>Mellow can keep small preferences to make future chats feel more personal.</p><label className="switch-line"><span><b>Use memory</b><small>Your memory stays on this device.</small></span><input type="checkbox" checked={preferences.memoryEnabled} onChange={(event) => setPreference("memoryEnabled", event.target.checked)} /><span className="switch-visual" /></label><div className="memory-empty"><Sparkles size={15} /> No saved memories yet <button type="button" onClick={() => toast("You can review memories here as they are created.")}>Manage memories</button></div></section>}
    {(section === "General" || section === "Custom instructions") && <section className="settings-section"><h2>Custom instructions</h2><p>Share the context or style you’d like Mellow to remember in chats.</p><textarea className="settings-textarea" value={preferences.instructions} maxLength={1200} onChange={(event) => setPreference("instructions", event.target.value)} placeholder="What should Mellow know about how you like to work?" /><div className="setting-line"><div><b>Response style</b><small>Choose the tone that fits the moment.</small></div><select value={preferences.responseStyle} onChange={(event) => setPreference("responseStyle", event.target.value)}>{["Normal", "Concise", "Explanatory", "Formal", "Creative"].map((style) => <option key={style}>{style}</option>)}</select></div></section>}
    {section === "Project" && selectedProject && <section className="settings-section"><h2>{selectedProject.name}</h2><p>Project guidance is added to chats you create here.</p><label className="field-label">Project instructions<textarea className="settings-textarea" value={selectedProject.instructions} onChange={(event) => updateProject(selectedProject.id, { instructions: event.target.value })} placeholder="Add useful context or preferences for this project." /></label><button className="danger-button" type="button" onClick={() => { if (window.confirm("Delete this project? Its chats will remain in your history.")) deleteProject(selectedProject.id); }}><Trash2 size={14} /> Delete project</button></section>}
    {section === "Local AI" && <section className="settings-section"><h2>Local AI with Ollama</h2><p>Mellow sends chat prompts to Ollama on this computer. No API keys or cloud account are used.</p><div className="privacy-card"><Activity size={17} /><div><b>{localInfo ? "Ollama is connected" : "Ollama is not connected"}</b><small>{localInfo ? `Version ${localInfo.version} · ${localInfo.models.length} installed model${localInfo.models.length === 1 ? "" : "s"}` : localError || "Install and open Ollama, then refresh this page."}</small></div><button type="button" className="button-quiet" onClick={refreshLocal} disabled={checkingLocal}>{checkingLocal ? "Checking…" : "Check again"}</button></div>{localInfo && localInfo.models.length > 0 ? <div className="setting-line"><div><b>Chat model</b><small>Choose one already installed in Ollama.</small></div><select value={localInfo.models.includes(preferences.ollamaModel) ? preferences.ollamaModel : ""} onChange={(event) => setPreference("ollamaModel", event.target.value)} aria-label="Ollama chat model"><option value="" disabled>Select an installed model</option>{localInfo.models.map((name) => <option key={name} value={name}>{name}</option>)}</select></div> : <div className="local-ai-setup"><b>Set up a small starter model</b><ol><li><a href="https://ollama.com/download/windows" target="_blank" rel="noreferrer">Install Ollama for Windows</a> and open it.</li><li>Open PowerShell and run <code>ollama pull qwen2.5:1.5b</code>.</li><li>Return here and choose <b>Check again</b>.</li></ol><small>The download is about 1 GB. Smaller models are a better starting point on PCs with limited memory.</small></div>}</section>}
    {(section === "General" || section === "Data & privacy") && <section className="settings-section"><h2>Data & privacy</h2><p>Manage the information saved locally by Mellow AI.</p><div className="privacy-card"><ShieldCheck size={17} /><div><b>Your data stays close</b><small>Chat history, projects, and settings are stored in a local SQLite database.</small></div></div><button type="button" className="danger-button" onClick={onClear}><Trash2 size={14} /> Delete local data</button></section>}
    {section === "About" && <section className="settings-section"><h2>Mellow AI for Windows</h2><p>A quieter space for questions, plans, and the things you’re figuring out.</p><div className="about-card"><img src="/mellow-icon.png" alt="" /><div><b>Mellow AI</b><small>Version 1.0.0 · Windows desktop</small></div></div><p className="about-footnote">Chat runs locally through Ollama. Image and video tools need separate local workflows.</p></section>}
  </div></div>;
}

export default App;
