import type { PermissionState } from "../types/nova";

interface PermissionsViewProps {
  permissions: PermissionState;
  screenSharingActive: boolean;
  onTogglePermission: (key: keyof PermissionState) => void;
  onStartScreenShare: () => void;
  onStopScreenShare: () => void;
}

const PERMISSION_ITEMS: {
  key: keyof PermissionState;
  title: string;
  androidApi: string;
  description: string;
}[] = [
  {
    key: "accessibility",
    title: "Accessibility Control Service",
    androidApi: "BIND_ACCESSIBILITY_SERVICE",
    description:
      "Allows NOVA to tap, swipe, scroll, enter text, observe UI changes, and verify actions. Password, OTP, and banking fields remain redacted.",
  },
  {
    key: "microphone",
    title: "Microphone & Live Voice",
    androidApi: "RECORD_AUDIO",
    description:
      "Enables real-time Hindi, Hinglish, and English voice conversation with Gemini Live API and interruptible responses.",
  },
  {
    key: "mediaProjection",
    title: "Screen Understanding (MediaProjection)",
    androidApi: "FOREGROUND_SERVICE_MEDIA_PROJECTION",
    description:
      "Explicit user-consented screen frame observation. Never records silently; displays an active foreground indicator.",
  },
  {
    key: "contactsAndPhone",
    title: "Contacts & Dialer Intents",
    androidApi: "READ_CONTACTS · ACTION_DIAL",
    description:
      "Lets NOVA look up Boss Chandan's contacts and prepare calls or messages with explicit pre-send confirmation.",
  },
  {
    key: "wakeWordForeground",
    title: "Wake-Word Foreground Listener",
    androidApi: "FOREGROUND_SERVICE_MICROPHONE",
    description:
      "Listens for 'Hey NOVA' while the app or foreground assistant notification is active, complying with Android 10+ mic restrictions.",
  },
];

export function PermissionsView({
  permissions,
  screenSharingActive,
  onTogglePermission,
  onStartScreenShare,
  onStopScreenShare,
}: PermissionsViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Permission & Security Dashboard
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Explicit consent gates for Boss Chandan. Disabling a permission immediately restricts that capability in NOVA.
          </p>
        </div>
        <button
          type="button"
          onClick={screenSharingActive ? onStopScreenShare : onStartScreenShare}
          className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white transition-colors whitespace-nowrap shrink-0"
        >
          {screenSharingActive ? "Stop Screen Consent" : "Grant Live Screen Share"}
        </button>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {PERMISSION_ITEMS.map((item) => {
          const enabled = permissions[item.key];
          return (
            <div
              key={item.key}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <span>{item.title}</span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      enabled
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {enabled ? "Granted" : "Revoked"}
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {item.androidApi}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTogglePermission(item.key)}
                className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  enabled
                    ? "border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    : "border-cyan-600 bg-cyan-600 text-white hover:bg-cyan-500"
                }`}
              >
                {enabled ? "Revoke" : "Grant Permission"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
