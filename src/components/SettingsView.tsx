import type { LanguageMode, NovaSettings } from "../types/nova";

interface SettingsViewProps {
  settings: NovaSettings;
  onUpdateSettings: (patch: Partial<NovaSettings>) => void;
  onClearChat: () => void;
}

const PRESET_VOICES = [
  { id: "Aoede", label: "Aoede (Warm, Natural)" },
  { id: "Zephyr", label: "Zephyr (Bright, Conversational)" },
  { id: "Kore", label: "Kore (Calm, Clear)" },
  { id: "Puck", label: "Puck (Energetic)" },
  { id: "Charon", label: "Charon (Deep, Steady)" },
];

export function SettingsView({ settings, onUpdateSettings, onClearChat }: SettingsViewProps) {
  return (
    <div className="space-y-6 max-w-3xl">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          NOVA AI Preferences & Safety Settings
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Configure Boss Chandan's default voice language, theme, confirmation rules, and wake-word behavior.
        </p>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {/* Default Language */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Default Conversation Language
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              NOVA auto-detects Hindi, Hinglish, and English while prioritizing your default.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 shrink-0">
            {(["Hinglish", "Hindi", "English"] as LanguageMode[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onUpdateSettings({ language: lang })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  settings.language === lang
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        {/* Theme */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Interface Appearance
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Switch between deep obsidian Dark mode and crisp Daylight mode.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 shrink-0">
            {(["dark", "light"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onUpdateSettings({ theme: t })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                  settings.theme === t
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Voice Selection */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Gemini Live Voice Persona
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select the natural voice timbre for real-time spoken responses.
            </p>
          </div>
          <select
            value={settings.voiceName}
            onChange={(e) => onUpdateSettings({ voiceName: e.target.value })}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {PRESET_VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        {/* Confirmation Gate */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Confirm Before Sending Messages or Posts
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pauses WhatsApp, SMS, Gmail, Instagram, and Facebook actions for Boss Chandan's approval.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ requireSendConfirmation: !settings.requireSendConfirmation })
            }
            className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              settings.requireSendConfirmation
                ? "border-cyan-600 bg-cyan-600 text-white"
                : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            }`}
          >
            {settings.requireSendConfirmation ? "Enforced" : "Disabled"}
          </button>
        </div>

        {/* Wake Word */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Optional Wake-Word Detection ("Hey NOVA")
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Listens via Web Speech / Foreground Service while session page is open.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ wakeWordEnabled: !settings.wakeWordEnabled })}
            className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              settings.wakeWordEnabled
                ? "border-cyan-600 bg-cyan-600 text-white"
                : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            }`}
          >
            {settings.wakeWordEnabled ? "Enabled" : "Off"}
          </button>
        </div>

        {/* Clear History */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Reset Conversation History
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Clears chat bubbles while keeping Boss Chandan's saved memory intact.
            </p>
          </div>
          <button
            type="button"
            onClick={onClearChat}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-red-300 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap shrink-0"
          >
            Clear History
          </button>
        </div>
      </div>
    </div>
  );
}
