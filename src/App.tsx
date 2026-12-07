import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Mic, MicOff, Send, ShieldCheck, Square } from "lucide-react";
import { AndroidDevicePanel } from "./components/AndroidDevicePanel";
import { AndroidProjectView } from "./components/AndroidProjectView";
import { MemoryView } from "./components/MemoryView";
import { NovaAvatar3D, type AvatarExpression } from "./components/NovaAvatar3D";
import { PermissionsView } from "./components/PermissionsView";
import { SettingsView } from "./components/SettingsView";
import { VoiceWaveform } from "./components/VoiceWaveform";
import { useNovaLive, type LiveToolCallPayload } from "./hooks/useNovaLive";
import type {
  ChatMessage,
  DeviceScreenState,
  MemoryItem,
  NovaSettings,
  PendingConfirmation,
  PermissionState,
  SupportedApp,
  TaskStep,
} from "./types/nova";

type NavTab = "assistant" | "permissions" | "memory" | "android" | "settings";

const STORAGE_KEYS = {
  SETTINGS: "nova_ai_settings_v1",
  MEMORY: "nova_ai_memory_v1",
  PERMISSIONS: "nova_ai_permissions_v1",
  APPS: "nova_ai_frequent_apps_v1",
};

const DEFAULT_SETTINGS: NovaSettings = {
  language: "Hinglish",
  theme: "dark",
  voiceName: "Aoede",
  requireSendConfirmation: true,
  wakeWordEnabled: false,
};

const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: "m-owner",
    key: "Owner Identity",
    value: "Always address user respectfully as Boss Chandan",
    category: "Identity",
    updatedAt: "Today",
  },
  {
    id: "m-lang",
    key: "Language Style",
    value: "Speak natural Hindi / Hinglish by default; switch to English when spoken to in English",
    category: "Language",
    updatedAt: "Today",
  },
  {
    id: "m-safety",
    key: "Sensitive Action Rule",
    value: "Require explicit confirmation before sending messages, calling, or posting",
    category: "Security",
    updatedAt: "Today",
  },
];

const DEFAULT_PERMISSIONS: PermissionState = {
  accessibility: true,
  microphone: true,
  mediaProjection: false,
  contactsAndPhone: true,
  wakeWordForeground: false,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function normalizeAppName(name?: string): SupportedApp {
  const key = (name || "").trim().toLowerCase();
  if (!key) return "Launcher";
  if (key.includes("youtube") || key === "yt") return "YouTube";
  if (key.includes("whatsapp") || key === "wa") return "WhatsApp";
  if (key.includes("chrome") || key.includes("browser") || key === "google") return "Chrome";
  if (key.includes("maps")) return "Google Maps";
  if (key.includes("gmail") || key.includes("email") || key === "mail") return "Gmail";
  if (key.includes("phone") || key.includes("dial") || key.includes("call")) return "Phone";
  if (key.includes("contact")) return "Contacts";
  if (key.includes("message") || key.includes("sms")) return "Messages";
  if (key.includes("camera")) return "Camera";
  if (key.includes("gallery") || key.includes("photo")) return "Gallery";
  if (key.includes("facebook") || key === "fb") return "Facebook";
  if (key.includes("instagram") || key === "insta" || key === "ig") return "Instagram";
  if (key.includes("setting")) return "Settings";
  return "Launcher";
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("assistant");
  const [settings, setSettings] = useState<NovaSettings>(() =>
    loadJson(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS)
  );
  const [memories, setMemories] = useState<MemoryItem[]>(() =>
    loadJson(STORAGE_KEYS.MEMORY, DEFAULT_MEMORIES)
  );
  const [permissions, setPermissions] = useState<PermissionState>(() =>
    loadJson(STORAGE_KEYS.PERMISSIONS, DEFAULT_PERMISSIONS)
  );
  const [frequentApps, setFrequentApps] = useState<Record<string, number>>(() =>
    loadJson(STORAGE_KEYS.APPS, { YouTube: 3, WhatsApp: 2, Chrome: 2 })
  );

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome-1",
      speaker: "NOVA",
      text: "Namaste Boss Chandan! Main NOVA hoon — aapka personal Android AI assistant. Boliye, aaj YouTube, WhatsApp, Chrome ya phone par kya kaam karna hai?",
      timestamp: nowTime(),
      language: "Hinglish",
    },
  ]);

  const [device, setDevice] = useState<DeviceScreenState>({
    activeApp: "Launcher",
    searchQuery: "",
    draftRecipient: "",
    draftMessage: "",
    scrollOffset: 0,
    lastTapLabel: null,
    lastVerifiedAction: "Home launcher ready",
    isSensitiveScreen: false,
    recentSentLog: [],
  });

  const [taskSteps, setTaskSteps] = useState<TaskStep[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [textInput, setTextInput] = useState("");
  const [isPlanning, setIsPlanning] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [textLipSyncAmp, setTextLipSyncAmp] = useState(0);
  const [previewExpression, setPreviewExpression] = useState<AvatarExpression | "auto">("auto");
  const lipSyncTimerRef = useRef<number | null>(null);

  const haltedRef = useRef(false);
  const confirmResolverRef = useRef<((approved: boolean) => void) | null>(null);
  const deviceRef = useRef(device);
  const permissionsRef = useRef(permissions);

  useEffect(() => {
    deviceRef.current = device;
  }, [device]);

  useEffect(() => {
    permissionsRef.current = permissions;
  }, [permissions]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle("dark", settings.theme === "dark");
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MEMORY, JSON.stringify(memories));
  }, [memories]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PERMISSIONS, JSON.stringify(permissions));
  }, [permissions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.APPS, JSON.stringify(frequentApps));
  }, [frequentApps]);

  const memorySummary = useMemo(
    () => memories.map((m) => `${m.key}: ${m.value}`).join(" | "),
    [memories]
  );

  const screenSummary = useMemo(() => {
    if (device.isSensitiveScreen) {
      return "Sensitive password/OTP screen active (redacted by security policy).";
    }
    return `Active app: ${device.activeApp}; query: ${device.searchQuery || "none"}; draftRecipient: ${device.draftRecipient || "none"}; draftMessage: ${device.draftMessage || "none"}; lastAction: ${device.lastVerifiedAction}`;
  }, [device]);

  const appendMessage = useCallback(
    (speaker: "Boss Chandan" | "NOVA", text: string, extra?: Partial<ChatMessage>) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          speaker,
          text,
          timestamp: nowTime(),
          ...extra,
        },
      ]);
    },
    []
  );

  const recordAppLaunch = useCallback((appName: SupportedApp) => {
    if (appName === "Launcher") return;
    setFrequentApps((prev) => ({
      ...prev,
      [appName]: (prev[appName] || 0) + 1,
    }));
  }, []);

  const handleStopAutomation = useCallback(() => {
    haltedRef.current = true;
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
      confirmResolverRef.current = null;
    }
    setPendingConfirm(null);
    setTaskSteps((prev) => [
      ...prev.slice(-6),
      {
        id: `stop-${Date.now()}`,
        label: "Automation stopped immediately by Boss Chandan",
        status: "stopped",
      },
    ]);
    appendMessage("NOVA", "Ji Boss Chandan, maine automation turant rok diya hai.");
  }, [appendMessage]);

  const handleConfirmDecision = useCallback(
    (approved: boolean) => {
      const current = pendingConfirm;
      setPendingConfirm(null);
      if (approved && current) {
        setDevice((prev) => ({
          ...prev,
          recentSentLog: [
            ...prev.recentSentLog,
            `${current.appName} → ${current.recipientOrTarget || "Confirmed"}: ${current.payloadPreview || current.actionSummary}`,
          ],
          lastVerifiedAction: `Confirmed ${current.actionSummary}`,
        }));
        setTaskSteps((prev) => [
          ...prev.slice(-6),
          {
            id: `conf-${Date.now()}`,
            label: `Confirmed: ${current.actionSummary}`,
            status: "verified",
          },
        ]);
        appendMessage("NOVA", `Done Boss Chandan! ${current.actionSummary} verify ho gaya.`);
      } else if (current) {
        setTaskSteps((prev) => [
          ...prev.slice(-6),
          {
            id: `canc-${Date.now()}`,
            label: `Cancelled: ${current.actionSummary}`,
            status: "stopped",
          },
        ]);
        appendMessage("NOVA", "Theek hai Boss Chandan, maine yeh action cancel kar diya hai.");
      }

      if (confirmResolverRef.current) {
        confirmResolverRef.current(approved);
        confirmResolverRef.current = null;
      }
    },
    [pendingConfirm, appendMessage]
  );

  const executeLiveToolCall = useCallback(
    async (call: LiveToolCallPayload): Promise<Record<string, unknown>> => {
      haltedRef.current = false;
      const args = call.args;

      if (call.name === "open_app") {
        const appName = normalizeAppName(String(args.appName || ""));
        const query = String(args.queryOrTarget || "");
        if (appName === "Launcher") {
          return { ok: false, error: "Unsupported or unknown application." };
        }
        recordAppLaunch(appName);
        setDevice((prev) => ({
          ...prev,
          activeApp: appName,
          searchQuery: query || prev.searchQuery,
          isSensitiveScreen: false,
          scrollOffset: 0,
          lastVerifiedAction: `Opened ${appName}${query ? ` (${query})` : ""}`,
        }));
        setTaskSteps((prev) => [
          ...prev.slice(-6),
          {
            id: `step-${Date.now()}`,
            label: `Opened ${appName}${query ? ` · "${query}"` : ""}`,
            status: "verified",
          },
        ]);
        return { ok: true, activeApp: appName, verified: true };
      }

      if (call.name === "perform_accessibility_action") {
        if (!permissionsRef.current.accessibility) {
          setTaskSteps((prev) => [
            ...prev.slice(-6),
            {
              id: `acc-${Date.now()}`,
              label: "Accessibility action blocked (permission disabled)",
              status: "blocked",
            },
          ]);
          return {
            ok: false,
            error: "Accessibility permission is disabled. Ask Boss Chandan to enable it in Permissions.",
          };
        }
        if (deviceRef.current.isSensitiveScreen) {
          return {
            ok: false,
            error: "Blocked by NOVA Security: Password or OTP screen detected.",
          };
        }

        const action = String(args.action || "");
        const target = String(args.targetLabel || "");
        const textVal = String(args.textInput || "");

        setDevice((prev) => {
          const next = { ...prev };
          if (action === "scroll_down") next.scrollOffset = Math.min(160, prev.scrollOffset + 40);
          else if (action === "scroll_up") next.scrollOffset = Math.max(0, prev.scrollOffset - 40);
          else if (action === "type_text") {
            if (prev.activeApp === "WhatsApp" || prev.activeApp === "Messages" || prev.activeApp === "Gmail") {
              next.draftMessage = textVal;
            } else {
              next.searchQuery = textVal;
            }
          } else if (action === "back" || action === "home") {
            next.activeApp = "Launcher";
          }
          next.lastTapLabel = target || action;
          next.lastVerifiedAction = `Verified ${action}${target ? ` on ${target}` : ""}`;
          return next;
        });

        setTaskSteps((prev) => [
          ...prev.slice(-6),
          {
            id: `step-${Date.now()}`,
            label: `Accessibility ${action}${target ? `: ${target}` : ""}`,
            status: "verified",
          },
        ]);
        return { ok: true, verified: true };
      }

      if (call.name === "read_accessible_screen") {
        if (!permissionsRef.current.accessibility) {
          return { ok: false, error: "Accessibility permission disabled." };
        }
        if (deviceRef.current.isSensitiveScreen) {
          return { ok: false, error: "Screen contains OTP/password fields (redacted)." };
        }
        return {
          ok: true,
          activeApp: deviceRef.current.activeApp,
          searchQuery: deviceRef.current.searchQuery,
          draftRecipient: deviceRef.current.draftRecipient,
          draftMessage: deviceRef.current.draftMessage,
        };
      }

      if (call.name === "request_action_confirmation") {
        const appName = String(args.appName || deviceRef.current.activeApp);
        const actionSummary = String(args.actionSummary || "Send message");
        const recipientOrTarget = String(args.recipientOrTarget || "");
        const payloadPreview = String(args.payloadPreview || "");

        setDevice((prev) => ({
          ...prev,
          activeApp: normalizeAppName(appName) !== "Launcher" ? normalizeAppName(appName) : prev.activeApp,
          draftRecipient: recipientOrTarget || prev.draftRecipient,
          draftMessage: payloadPreview || prev.draftMessage,
          lastVerifiedAction: "Awaiting Boss Chandan confirmation",
        }));

        const approved = await new Promise<boolean>((resolve) => {
          confirmResolverRef.current = resolve;
          setPendingConfirm({
            id: `confirm-${Date.now()}`,
            toolCallId: call.id,
            appName,
            actionSummary,
            recipientOrTarget,
            payloadPreview,
          });
        });

        return {
          approved,
          message: approved
            ? "Boss Chandan confirmed and completed action."
            : "Boss Chandan declined the action.",
        };
      }

      if (call.name === "save_owner_preference") {
        const key = String(args.key || "Preference");
        const value = String(args.value || "");
        if (value) {
          setMemories((prev) => [
            {
              id: `mem-${Date.now()}`,
              key,
              value,
              category: "Preference",
              updatedAt: "Just now",
            },
            ...prev,
          ]);
        }
        return { ok: true, saved: key };
      }

      return { ok: false, error: "Unknown tool" };
    },
    [recordAppLaunch]
  );

  const live = useNovaLive({
    language: settings.language,
    voiceName: settings.voiceName,
    memorySummary,
    screenSummary,
    micPermissionGranted: permissions.microphone,
    onTranscript: (speaker, text) => {
      appendMessage(speaker, text);
    },
    onToolCall: executeLiveToolCall,
    onError: (msg) => {
      setBannerError(msg);
    },
  });

  // Optional browser wake-word ("Hey NOVA") when enabled and Live session is disconnected
  useEffect(() => {
    if (!settings.wakeWordEnabled || live.status !== "disconnected" || !permissions.microphone) {
      return;
    }
    interface BrowserSpeechRecognition {
      continuous: boolean;
      interimResults: boolean;
      lang: string;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      start: () => void;
      stop: () => void;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = settings.language === "Hindi" ? "hi-IN" : "en-IN";

    recognition.onresult = (ev) => {
      const latest = ev.results[ev.results.length - 1]?.[0]?.transcript?.toLowerCase() || "";
      if (latest.includes("hey nova") || latest.includes("ok nova") || latest.includes("hello nova")) {
        recognition.stop();
        live.connect();
      }
    };
    recognition.onerror = () => {};
    try {
      recognition.start();
    } catch {
      // ignore browser gesture constraints
    }

    return () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    };
  }, [settings.wakeWordEnabled, settings.language, live.status, permissions.microphone, live]);

  const handleSendTextCommand = async (rawCmd?: string) => {
    const cmd = (rawCmd ?? textInput).trim();
    if (!cmd || isPlanning) return;
    if (!rawCmd) setTextInput("");

    haltedRef.current = false;
    setBannerError(null);
    appendMessage("Boss Chandan", cmd);
    setIsPlanning(true);

    try {
      const res = await fetch("/api/nova/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: cmd,
          language: settings.language,
          memorySummary,
          screenSummary,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        reply?: string;
        detectedLanguage?: string;
        blockedForSecurity?: boolean;
        requiresConfirmation?: boolean;
        confirmationPrompt?: string;
        steps?: Array<{
          type: string;
          appName?: string;
          target?: string;
          textValue?: string;
        }>;
      };

      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to reach NOVA backend.");
      }

      if (data.blockedForSecurity) {
        setTaskSteps([
          {
            id: `sec-${Date.now()}`,
            label: "Security policy blocked password/OTP/payment action",
            status: "blocked",
          },
        ]);
        appendMessage(
          "NOVA",
          data.reply || "Sorry Boss Chandan, main passwords, OTPs, ya unauthorized transactions access nahi kar sakti.",
          { blocked: true }
        );
        return;
      }

      const plannedSteps = data.steps || [];
      const newSteps: TaskStep[] = [];

      for (const step of plannedSteps) {
        if (haltedRef.current) break;

        if (step.type === "open_app") {
          const app = normalizeAppName(
            step.appName || step.target || data.reply || cmd
          );
          if (app !== "Launcher") {
            recordAppLaunch(app);
            setDevice((prev) => ({
              ...prev,
              activeApp: app,
              searchQuery: step.target || step.textValue || "",
              isSensitiveScreen: false,
              lastVerifiedAction: `Opened ${app}`,
            }));
            newSteps.push({
              id: `s-${Math.random()}`,
              label: `Opened ${app}${step.target ? ` · ${step.target}` : ""}`,
              status: "verified",
            });
          } else {
            newSteps.push({
              id: `s-${Math.random()}`,
              label: `App "${step.appName || "unknown"}" unavailable`,
              status: "failed",
            });
          }
        } else if (
          step.type === "tap" ||
          step.type === "scroll_up" ||
          step.type === "scroll_down" ||
          step.type === "type_text" ||
          step.type === "read_screen"
        ) {
          if (!permissions.accessibility) {
            newSteps.push({
              id: `s-${Math.random()}`,
              label: `Accessibility needed for ${step.type}`,
              status: "blocked",
            });
          } else {
            setDevice((prev) => ({
              ...prev,
              draftRecipient: step.target || prev.draftRecipient,
              draftMessage: step.textValue || prev.draftMessage,
              scrollOffset:
                step.type === "scroll_down"
                  ? Math.min(160, prev.scrollOffset + 40)
                  : step.type === "scroll_up"
                    ? Math.max(0, prev.scrollOffset - 40)
                    : prev.scrollOffset,
              lastVerifiedAction: `Verified ${step.type}`,
            }));
            newSteps.push({
              id: `s-${Math.random()}`,
              label: `Accessibility ${step.type}${step.target ? ` · ${step.target}` : ""}`,
              status: "verified",
            });
          }
        }
      }

      if (newSteps.length > 0) {
        setTaskSteps(newSteps);
      }

      if (data.requiresConfirmation && settings.requireSendConfirmation) {
        const lastStep = plannedSteps[plannedSteps.length - 1];
        setPendingConfirm({
          id: `conf-${Date.now()}`,
          appName: lastStep?.appName || deviceRef.current.activeApp,
          actionSummary: data.confirmationPrompt || "Confirm sending or publishing action",
          recipientOrTarget: lastStep?.target || deviceRef.current.draftRecipient || "Recipient",
          payloadPreview: lastStep?.textValue || deviceRef.current.draftMessage || cmd,
        });
      }

      const replyText = data.reply || "Ji Boss Chandan, task ready hai.";
      appendMessage("NOVA", replyText, { language: data.detectedLanguage });
      // Drive natural lip-sync pulse for text reply duration
      if (lipSyncTimerRef.current) clearInterval(lipSyncTimerRef.current);
      const started = Date.now();
      const durationMs = Math.min(3600, Math.max(1400, replyText.length * 38));
      lipSyncTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - started;
        if (elapsed >= durationMs) {
          if (lipSyncTimerRef.current) clearInterval(lipSyncTimerRef.current);
          lipSyncTimerRef.current = null;
          setTextLipSyncAmp(0);
          return;
        }
        const env = 0.35 + 0.45 * Math.abs(Math.sin(elapsed * 0.014));
        setTextLipSyncAmp(env);
      }, 60);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Command failed.";
      setBannerError(msg);
      appendMessage("NOVA", `Boss Chandan, error aaya hai: ${msg}`, { blocked: true });
    } finally {
      setIsPlanning(false);
    }
  };

  const liveExpression: AvatarExpression =
    live.status === "speaking" || textLipSyncAmp > 0
      ? "speaking"
      : live.status === "listening"
        ? "listening"
        : live.status === "connecting" || live.status === "reconnecting" || isPlanning
          ? "thinking"
          : live.status === "error"
            ? "error"
            : "idle";

  const avatarExpression: AvatarExpression =
    previewExpression === "auto" ? liveExpression : previewExpression;

  const activeAmplitude =
    previewExpression === "speaking"
      ? 0.55
      : Math.max(live.amplitude, textLipSyncAmp);

  const isLiveActive =
    live.status === "listening" ||
    live.status === "speaking" ||
    live.status === "connecting" ||
    live.status === "reconnecting";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("assistant");
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            NOVA AI
          </a>

          <nav className="flex items-center gap-4 sm:gap-6 overflow-x-auto text-sm font-medium">
            {(
              [
                { id: "assistant", label: "Assistant" },
                { id: "permissions", label: "Permissions" },
                { id: "memory", label: "Memory" },
                { id: "android", label: "Android APK" },
                { id: "settings", label: "Settings" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? "border-cyan-600 dark:border-cyan-400 text-slate-900 dark:text-slate-100"
                    : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden sm:flex items-center shrink-0">
            <a
              href="/api/android-project/download"
              download="NOVA-AI-Android-Studio.zip"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Android ZIP
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {bannerError && (
          <div className="mb-5 p-4 rounded-xl border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 flex items-center justify-between gap-4 text-sm text-red-700 dark:text-red-300">
            <span>{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="text-xs font-medium underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === "assistant" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left/Center 7 Cols: 3D NOVA Orb, Voice Controls, Confirmation, Task Status & Chat */}
            <div className="lg:col-span-7 space-y-5">
              {/* 3D Orb & Voice Console */}
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      Boss Chandan's Personal Intelligence
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Default: {settings.language} · State: {avatarExpression} · Gemini Live
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleStopAutomation}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop Automation
                  </button>
                </div>

                {/* Isolated 3D WebGL AI Girl Avatar Canvas */}
                <NovaAvatar3D
                  expression={avatarExpression}
                  amplitude={activeAmplitude}
                  theme={settings.theme}
                  onAvatarTap={() => {
                    if (isLiveActive) live.disconnect();
                    else live.connect();
                  }}
                />

                <div className="flex items-center justify-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 w-fit mx-auto mb-3">
                  {(["auto", "listening", "thinking", "speaking"] as const).map((expr) => (
                    <button
                      key={expr}
                      type="button"
                      onClick={() => setPreviewExpression(expr)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                        previewExpression === expr
                          ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                      }`}
                    >
                      {expr === "auto" ? "Live State" : expr}
                    </button>
                  ))}
                </div>

                <VoiceWaveform
                  amplitude={activeAmplitude}
                  active={isLiveActive || textLipSyncAmp > 0 || previewExpression === "speaking"}
                  speaking={avatarExpression === "speaking"}
                />

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => (isLiveActive ? live.disconnect() : live.connect())}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                      isLiveActive
                        ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
                        : "bg-cyan-600 hover:bg-cyan-500 text-white"
                    }`}
                  >
                    {isLiveActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    {isLiveActive ? "End Live Voice" : "Talk to NOVA"}
                  </button>

                  {isLiveActive && (
                    <button
                      type="button"
                      onClick={() =>
                        live.screenSharing ? live.stopScreenShare() : live.startScreenShare()
                      }
                      className="px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      {live.screenSharing ? "Stop Screen Share" : "Share Screen Frame"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        theme: prev.theme === "dark" ? "light" : "dark",
                      }))
                    }
                    className="px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {settings.theme === "dark" ? "Light Theme" : "Dark Theme"}
                  </button>
                </div>

                {/* Quick Natural Command Presets */}
                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2 justify-center">
                  {[
                    "YouTube pe Arijit Singh search karo",
                    "WhatsApp pe Aman ko message prepare karo: Reaching in 10 mins",
                    "Chrome pe ISRO latest news search karo",
                    "Phone Settings kholo",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => handleSendTextCommand(sample)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </section>

              {/* Confirmation Gate */}
              {pendingConfirm && (
                <section className="rounded-2xl border border-amber-400/60 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/25 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>Confirmation Required · {pendingConfirm.appName}</span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {pendingConfirm.actionSummary}
                  </p>
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
                    Target: {pendingConfirm.recipientOrTarget} · Payload: {pendingConfirm.payloadPreview}
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleConfirmDecision(true)}
                      className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white whitespace-nowrap shrink-0"
                    >
                      Confirm & Execute
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmDecision(false)}
                      className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                </section>
              )}

              {/* Live Task Verification */}
              {taskSteps.length > 0 && (
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Live Task Execution & Verification
                  </h2>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {taskSteps.map((step) => (
                      <div
                        key={step.id}
                        className="py-2 flex items-center justify-between gap-4 text-xs"
                      >
                        <span className="text-slate-800 dark:text-slate-200">{step.label}</span>
                        <span
                          className={`font-medium shrink-0 ${
                            step.status === "verified"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : step.status === "blocked" || step.status === "failed"
                                ? "text-red-600 dark:text-red-400"
                                : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {step.status === "verified"
                            ? "Verified"
                            : step.status === "blocked"
                              ? "Blocked"
                              : step.status === "stopped"
                                ? "Stopped"
                                : "Failed"}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Chat History & Text Command Input */}
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Conversation History
                  </h2>
                  <span className="text-xs tabular-nums text-slate-500">
                    {messages.length} turns
                  </span>
                </div>

                <div className="p-4 space-y-3 max-h-[260px] overflow-y-auto">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl text-sm ${
                        m.speaker === "Boss Chandan"
                          ? "bg-slate-100 dark:bg-slate-800/80 ml-8"
                          : "border border-slate-200 dark:border-slate-800 mr-8"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                        <span className="font-semibold text-cyan-700 dark:text-cyan-400">
                          {m.speaker}
                        </span>
                        <span>·</span>
                        <span className="tabular-nums">{m.timestamp}</span>
                        {m.language && (
                          <>
                            <span>·</span>
                            <span>{m.language}</span>
                          </>
                        )}
                      </div>
                      <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{m.text}</p>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendTextCommand();
                  }}
                  className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Boss Chandan, Hindi, Hinglish ya English mein command likhein..."
                    className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={isPlanning}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {isPlanning ? "Thinking..." : "Send"}
                  </button>
                </form>
              </section>
            </div>

            {/* Right 5 Cols: Live Android Device Viewport */}
            <div className="lg:col-span-5">
              <AndroidDevicePanel
                device={device}
                accessibilityEnabled={permissions.accessibility}
                darkTheme={settings.theme === "dark"}
                onSelectApp={(app) => {
                  recordAppLaunch(app);
                  setDevice((prev) => ({
                    ...prev,
                    activeApp: app,
                    isSensitiveScreen: false,
                    scrollOffset: 0,
                    lastVerifiedAction: app === "Launcher" ? "Home launcher ready" : `Opened ${app}`,
                  }));
                }}
                onUpdateDevice={(patch) => setDevice((prev) => ({ ...prev, ...patch }))}
                onScroll={(dir) => {
                  if (!permissions.accessibility) {
                    setBannerError("Accessibility permission is disabled. Grant it to scroll.");
                    return;
                  }
                  setDevice((prev) => ({
                    ...prev,
                    scrollOffset:
                      dir === "down"
                        ? Math.min(160, prev.scrollOffset + 40)
                        : Math.max(0, prev.scrollOffset - 40),
                    lastVerifiedAction: `Scrolled ${dir}`,
                  }));
                }}
                onSimulateSensitiveScreen={() => {
                  setDevice((prev) => ({
                    ...prev,
                    isSensitiveScreen: true,
                    lastVerifiedAction: "OTP/Password screen protected",
                  }));
                }}
                onToggleTheme={() =>
                  setSettings((prev) => ({
                    ...prev,
                    theme: prev.theme === "dark" ? "light" : "dark",
                  }))
                }
                onRequestSendConfirm={(app, recipient, payload) => {
                  if (!settings.requireSendConfirmation) {
                    setDevice((prev) => ({
                      ...prev,
                      recentSentLog: [...prev.recentSentLog, `${app} → ${recipient}: ${payload}`],
                      lastVerifiedAction: `Sent via ${app}`,
                    }));
                    appendMessage("NOVA", `Done Boss Chandan! ${app} par ${recipient} ko action complete ho gaya.`);
                    return;
                  }
                  setPendingConfirm({
                    id: `conf-${Date.now()}`,
                    appName: app,
                    actionSummary: `Confirm ${app} action for ${recipient}`,
                    recipientOrTarget: recipient,
                    payloadPreview: payload,
                  });
                }}
              />
            </div>
          </div>
        )}

        {activeTab === "permissions" && (
          <PermissionsView
            permissions={permissions}
            screenSharingActive={live.screenSharing}
            onTogglePermission={(key) =>
              setPermissions((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            onStartScreenShare={live.startScreenShare}
            onStopScreenShare={live.stopScreenShare}
          />
        )}

        {activeTab === "memory" && (
          <MemoryView
            memories={memories}
            frequentApps={frequentApps}
            onAddMemory={(key, value, category) =>
              setMemories((prev) => [
                {
                  id: `mem-${Date.now()}`,
                  key,
                  value,
                  category,
                  updatedAt: "Just now",
                },
                ...prev,
              ])
            }
            onUpdateMemory={(id, key, value) =>
              setMemories((prev) =>
                prev.map((m) => (m.id === id ? { ...m, key, value, updatedAt: "Edited" } : m))
              )
            }
            onDeleteMemory={(id) =>
              setMemories((prev) => prev.filter((m) => m.id !== id))
            }
          />
        )}

        {activeTab === "android" && <AndroidProjectView />}

        {activeTab === "settings" && (
          <SettingsView
            settings={settings}
            onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onClearChat={() =>
              setMessages([
                {
                  id: `reset-${Date.now()}`,
                  speaker: "NOVA",
                  text: "History clear ho gayi hai Boss Chandan. Main taiyaar hoon!",
                  timestamp: nowTime(),
                  language: settings.language,
                },
              ])
            }
          />
        )}
      </main>
    </div>
  );
}
