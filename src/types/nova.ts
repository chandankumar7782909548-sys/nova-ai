export type LanguageMode = "Hinglish" | "Hindi" | "English";

export type SupportedApp =
  | "Launcher"
  | "YouTube"
  | "WhatsApp"
  | "Chrome"
  | "Google Maps"
  | "Gmail"
  | "Phone"
  | "Contacts"
  | "Messages"
  | "Camera"
  | "Gallery"
  | "Facebook"
  | "Instagram"
  | "Settings";

export interface MemoryItem {
  id: string;
  key: string;
  value: string;
  category: "Identity" | "Language" | "App Habit" | "Security" | "Preference";
  updatedAt: string;
}

export interface PermissionState {
  accessibility: boolean;
  microphone: boolean;
  mediaProjection: boolean;
  contactsAndPhone: boolean;
  wakeWordForeground: boolean;
}

export interface ChatMessage {
  id: string;
  speaker: "Boss Chandan" | "NOVA";
  text: string;
  timestamp: string;
  language?: string;
  blocked?: boolean;
}

export interface TaskStep {
  id: string;
  label: string;
  status: "running" | "verified" | "blocked" | "stopped" | "failed";
  detail?: string;
}

export interface PendingConfirmation {
  id: string;
  toolCallId?: string;
  appName: string;
  actionSummary: string;
  recipientOrTarget: string;
  payloadPreview: string;
}

export interface NovaSettings {
  language: LanguageMode;
  theme: "dark" | "light";
  voiceName: string;
  requireSendConfirmation: boolean;
  wakeWordEnabled: boolean;
}

export interface DeviceScreenState {
  activeApp: SupportedApp;
  searchQuery: string;
  draftRecipient: string;
  draftMessage: string;
  scrollOffset: number;
  lastTapLabel: string | null;
  lastVerifiedAction: string;
  isSensitiveScreen: boolean;
  recentSentLog: string[];
}
