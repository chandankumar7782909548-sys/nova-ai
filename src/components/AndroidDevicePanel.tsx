import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Chrome,
  Compass,
  ExternalLink,
  Image,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Search,
  Settings,
  ShieldAlert,
  Users,
  Youtube,
  Share2,
  Heart,
  ChevronLeft,
  Home,
} from "lucide-react";
import type { DeviceScreenState, SupportedApp } from "../types/nova";

interface AndroidDevicePanelProps {
  device: DeviceScreenState;
  accessibilityEnabled: boolean;
  darkTheme: boolean;
  onSelectApp: (app: SupportedApp) => void;
  onUpdateDevice: (patch: Partial<DeviceScreenState>) => void;
  onScroll: (dir: "up" | "down") => void;
  onSimulateSensitiveScreen: () => void;
  onToggleTheme: () => void;
  onRequestSendConfirm: (app: SupportedApp, recipient: string, payload: string) => void;
}

const APP_LIST: { name: SupportedApp; color: string; icon: typeof Youtube }[] = [
  { name: "YouTube", color: "bg-red-600 text-white", icon: Youtube },
  { name: "WhatsApp", color: "bg-emerald-600 text-white", icon: MessageCircle },
  { name: "Chrome", color: "bg-sky-600 text-white", icon: Chrome },
  { name: "Google Maps", color: "bg-teal-600 text-white", icon: Compass },
  { name: "Gmail", color: "bg-rose-600 text-white", icon: Mail },
  { name: "Phone", color: "bg-blue-600 text-white", icon: Phone },
  { name: "Contacts", color: "bg-indigo-600 text-white", icon: Users },
  { name: "Messages", color: "bg-cyan-600 text-white", icon: MessageSquare },
  { name: "Camera", color: "bg-slate-700 text-white", icon: Camera },
  { name: "Gallery", color: "bg-amber-600 text-white", icon: Image },
  { name: "Facebook", color: "bg-blue-700 text-white", icon: Share2 },
  { name: "Instagram", color: "bg-pink-600 text-white", icon: Heart },
  { name: "Settings", color: "bg-slate-600 text-white", icon: Settings },
];

function getExternalAppUrl(device: DeviceScreenState): { label: string; href: string } | null {
  const q = encodeURIComponent(device.searchQuery || "");
  const msg = encodeURIComponent(device.draftMessage || "");
  switch (device.activeApp) {
    case "YouTube":
      return {
        label: "Open YouTube",
        href: q ? `https://www.youtube.com/results?search_query=${q}` : "https://www.youtube.com",
      };
    case "WhatsApp":
      return {
        label: "Open WhatsApp",
        href: msg ? `https://wa.me/?text=${msg}` : "https://wa.me/",
      };
    case "Chrome":
      return {
        label: "Open Google",
        href: q ? `https://www.google.com/search?q=${q}` : "https://www.google.com",
      };
    case "Google Maps":
      return {
        label: "Open Maps",
        href: q ? `https://www.google.com/maps/search/?api=1&query=${q}` : "https://maps.google.com",
      };
    case "Gmail":
      return {
        label: "Open Gmail",
        href: `https://mail.google.com/mail/?view=cm&body=${msg}`,
      };
    case "Phone":
      return {
        label: "Dial Number",
        href: `tel:${encodeURIComponent(device.draftRecipient || device.searchQuery || "")}`,
      };
    case "Messages":
      return {
        label: "Open SMS",
        href: `sms:?body=${msg}`,
      };
    case "Facebook":
      return {
        label: "Open Facebook",
        href: q ? `https://www.facebook.com/search/top/?q=${q}` : "https://www.facebook.com",
      };
    case "Instagram":
      return {
        label: "Open Instagram",
        href: q ? `https://www.instagram.com/${q}/` : "https://www.instagram.com",
      };
    default:
      return null;
  }
}

export function AndroidDevicePanel({
  device,
  accessibilityEnabled,
  darkTheme,
  onSelectApp,
  onUpdateDevice,
  onScroll,
  onSimulateSensitiveScreen,
  onToggleTheme,
  onRequestSendConfirm,
}: AndroidDevicePanelProps) {
  const externalLink = getExternalAppUrl(device);

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            Android Accessibility Viewport
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {device.activeApp} · {accessibilityEnabled ? "Accessibility active" : "Accessibility disabled"}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSimulateSensitiveScreen}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Test OTP Guard
          </button>
          <button
            type="button"
            onClick={() => onSelectApp("Launcher")}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Home
          </button>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between bg-slate-100 dark:bg-slate-950/70">
        {/* Android Viewport Frame */}
        <div className="mx-auto w-full max-w-[340px] rounded-[26px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
          {/* Status bar */}
          <div className="flex items-center justify-between px-4 py-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <span>NOVA OS · API 35</span>
            <div className="flex items-center gap-2">
              {externalLink && !device.isSensitiveScreen && (
                <a
                  href={externalLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 hover:underline font-sans font-medium"
                >
                  <span>{externalLink.label}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {!externalLink && <span>{device.activeApp}</span>}
            </div>
          </div>

          {/* Screen Body */}
          <div className="h-[360px] overflow-y-auto p-4 space-y-3">
            {device.isSensitiveScreen ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-3">
                <ShieldAlert className="w-9 h-9 text-amber-500" />
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  OTP & Password Screen Protected
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  NOVA Security Policy blocked screen reading and input automation on this sensitive view.
                </p>
                <button
                  type="button"
                  onClick={() => onSelectApp("Launcher")}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 whitespace-nowrap shrink-0"
                >
                  Return to Safe Screen
                </button>
              </div>
            ) : device.activeApp === "Launcher" ? (
              <div className="grid grid-cols-4 gap-2.5 pt-1">
                {APP_LIST.map((app) => {
                  const Icon = app.icon;
                  return (
                    <button
                      key={app.name}
                      type="button"
                      onClick={() => onSelectApp(app.name)}
                      className="flex flex-col items-center gap-1.5 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${app.color}`}>
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] text-slate-700 dark:text-slate-300 truncate max-w-full">
                        {app.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <ActiveAppContent
                device={device}
                accessibilityEnabled={accessibilityEnabled}
                darkTheme={darkTheme}
                onSelectApp={onSelectApp}
                onUpdateDevice={onUpdateDevice}
                onScroll={onScroll}
                onToggleTheme={onToggleTheme}
                onRequestSendConfirm={onRequestSendConfirm}
              />
            )}
          </div>

          {/* Android Navigation Bar */}
          <div className="flex items-center justify-around py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => onSelectApp("Launcher")}
              aria-label="Back"
              className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectApp("Launcher")}
              aria-label="Home"
              className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <Home className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onScroll("down")}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 px-2 py-1"
            >
              Scroll
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
          <span className="truncate">Verified: {device.lastVerifiedAction}</span>
          <span className="tabular-nums shrink-0">Scroll {device.scrollOffset}px</span>
        </div>
      </div>
    </div>
  );
}

function ActiveAppContent({
  device,
  accessibilityEnabled,
  darkTheme,
  onSelectApp,
  onUpdateDevice,
  onScroll,
  onToggleTheme,
  onRequestSendConfirm,
}: {
  device: DeviceScreenState;
  accessibilityEnabled: boolean;
  darkTheme: boolean;
  onSelectApp: (app: SupportedApp) => void;
  onUpdateDevice: (patch: Partial<DeviceScreenState>) => void;
  onScroll: (dir: "up" | "down") => void;
  onToggleTheme: () => void;
  onRequestSendConfirm: (app: SupportedApp, recipient: string, payload: string) => void;
}) {
  const { activeApp, searchQuery, draftRecipient, draftMessage, scrollOffset, recentSentLog } = device;
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedPhotos, setCapturedPhotos] = useState<string[]>([]);
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState<number | null>(null);
  const [wifiOn, setWifiOn] = useState(true);
  const [btOn, setBtOn] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (activeApp !== "Camera" && streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraActive(false);
    }
  }, [activeApp]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
      onUpdateDevice({ lastVerifiedAction: "Camera viewfinder active" });
    } catch {
      onUpdateDevice({ lastVerifiedAction: "Camera permission unavailable in browser" });
    }
  };

  const captureSnapshot = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const canvas = document.createElement("canvas");
    canvas.width = vid.videoWidth || 320;
    canvas.height = vid.videoHeight || 240;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", 0.8);
      setCapturedPhotos((prev) => [url, ...prev]);
      onUpdateDevice({ lastVerifiedAction: "Photo captured to Gallery" });
    }
  };

  if (activeApp === "YouTube") {
    const videos = [
      `${searchQuery || "Arijit Singh"} · Live Acoustic Session`,
      `${searchQuery || "Tech"} · Android Kotlin Compose Deep Dive`,
      `${searchQuery || "Lo-Fi"} · Focus Beats for Boss Chandan`,
      `Trending India · Space & Science Documentary`,
    ];
    return (
      <div className="space-y-3" style={{ transform: `translateY(-${Math.min(scrollOffset, 80)}px)` }}>
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onUpdateDevice({ searchQuery: e.target.value })}
            placeholder="Search YouTube..."
            className="w-full bg-transparent text-slate-800 dark:text-slate-100 outline-none"
          />
        </div>
        {selectedVideo && (
          <div className="p-3 rounded-xl bg-slate-900 text-white space-y-1.5">
            <p className="text-[11px] text-cyan-400">Now Playing Preview</p>
            <p className="text-xs font-medium">{selectedVideo}</p>
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(selectedVideo)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-sky-300 underline"
            >
              Watch on YouTube <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
        {videos.map((title, i) => (
          <button
            key={title}
            type="button"
            onClick={() => {
              setSelectedVideo(title);
              onUpdateDevice({ lastVerifiedAction: `Selected YouTube video #${i + 1}` });
            }}
            className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 space-y-1.5"
          >
            <div className="h-14 rounded-lg bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-xs font-medium text-slate-600 dark:text-slate-300">
              Play Video #{i + 1}
            </div>
            <p className="text-xs font-medium text-slate-900 dark:text-slate-100">{title}</p>
          </button>
        ))}
      </div>
    );
  }

  if (activeApp === "WhatsApp" || activeApp === "Messages" || activeApp === "Gmail") {
    return (
      <div className="space-y-3">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
          <label className="text-[11px] text-slate-500 block">Recipient</label>
          <input
            type="text"
            value={draftRecipient}
            onChange={(e) => onUpdateDevice({ draftRecipient: e.target.value })}
            placeholder="Aman, Mom, or email..."
            className="w-full text-xs font-medium bg-transparent text-slate-900 dark:text-slate-100 outline-none"
          />
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
          <label className="text-[11px] text-slate-500 block">Prepared Draft</label>
          <textarea
            rows={3}
            value={draftMessage}
            onChange={(e) => onUpdateDevice({ draftMessage: e.target.value })}
            placeholder="Write message or ask NOVA in Hindi/English..."
            className="w-full text-xs bg-transparent text-slate-800 dark:text-slate-200 outline-none resize-none"
          />
        </div>
        <button
          type="button"
          onClick={() =>
            onRequestSendConfirm(
              activeApp,
              draftRecipient || "Selected Contact",
              draftMessage || "Hello from Boss Chandan"
            )
          }
          className="w-full py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white"
        >
          Prepare & Ask Confirmation
        </button>
        {recentSentLog.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-[11px] font-medium text-slate-500">Confirmed Dispatches</p>
            {recentSentLog.slice(-3).map((item, idx) => (
              <p key={idx} className="text-xs text-emerald-600 dark:text-emerald-400">
                {item}
              </p>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeApp === "Contacts" || activeApp === "Phone") {
    const contacts = [
      { name: "Aman Sharma", phone: "+91 98110 22410" },
      { name: "Mom", phone: "+91 98201 44109" },
      { name: "Rahul Dev", phone: "+91 97170 88321" },
      { name: "Office Desk", phone: "+91 11 4050 2200" },
    ].filter(
      (c) =>
        !searchQuery ||
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.includes(searchQuery)
    );
    return (
      <div className="space-y-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onUpdateDevice({ searchQuery: e.target.value })}
          placeholder="Search contact or number..."
          className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 outline-none"
        />
        {contacts.map((c) => (
          <div
            key={c.name}
            className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800"
          >
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{c.name}</p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500">{c.phone}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRequestSendConfirm("Phone", c.name, `Call ${c.phone}`)}
                className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                Call
              </button>
              <a
                href={`tel:${c.phone.replace(/\s+/g, "")}`}
                className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                Dial
              </a>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (activeApp === "Chrome" || activeApp === "Google Maps") {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onUpdateDevice({ searchQuery: e.target.value })}
            placeholder={activeApp === "Chrome" ? "Search Google or URL..." : "Search destination..."}
            className="w-full bg-transparent text-slate-800 dark:text-slate-100 outline-none"
          />
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            {searchQuery
              ? `${activeApp}: "${searchQuery}"`
              : `${activeApp} Ready for Boss Chandan`}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {activeApp === "Chrome"
              ? "Accessible web search ready. Tap Open Google above to launch in a live browser tab."
              : "Navigation viewport ready. Tap Open Maps above for live directions."}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onScroll("up")}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
          >
            Scroll Up
          </button>
          <button
            type="button"
            onClick={() => onScroll("down")}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
          >
            Scroll Down
          </button>
        </div>
      </div>
    );
  }

  if (activeApp === "Camera") {
    return (
      <div className="space-y-3">
        <div className="h-44 rounded-xl bg-slate-950 flex items-center justify-center overflow-hidden border border-slate-800">
          {cameraActive ? (
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          ) : (
            <div className="text-center p-4 space-y-2">
              <Camera className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-400">Camera viewfinder standby</p>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="flex-1 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white"
            >
              Start Camera Preview
            </button>
          ) : (
            <button
              type="button"
              onClick={captureSnapshot}
              className="flex-1 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white"
            >
              Capture Photo
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectApp("Gallery")}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
          >
            Gallery ({capturedPhotos.length})
          </button>
        </div>
      </div>
    );
  }

  if (activeApp === "Gallery") {
    const items = capturedPhotos.length > 0 ? capturedPhotos : [];
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Photos & Captures ({items.length})
          </p>
          <button
            type="button"
            onClick={() => onSelectApp("Camera")}
            className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline"
          >
            Open Camera
          </button>
        </div>
        {items.length === 0 ? (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <p>Gallery is open and accessible. No photos captured in this session yet.</p>
            <button
              type="button"
              onClick={() => onSelectApp("Camera")}
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium"
            >
              Take a Photo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {items.map((src, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedPhotoIdx(idx === selectedPhotoIdx ? null : idx)}
                className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800"
              >
                <img src={src} alt={`Captured photo ${idx + 1}`} className="w-full h-24 object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeApp === "Facebook" || activeApp === "Instagram") {
    return (
      <div className="space-y-3">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
          <label className="text-[11px] text-slate-500 block">
            {activeApp} Post Draft / Search
          </label>
          <textarea
            rows={3}
            value={draftMessage || searchQuery}
            onChange={(e) => onUpdateDevice({ draftMessage: e.target.value })}
            placeholder={`Write a ${activeApp} caption or post for Boss Chandan...`}
            className="w-full text-xs bg-transparent text-slate-800 dark:text-slate-200 outline-none resize-none"
          />
          <button
            type="button"
            onClick={() =>
              onRequestSendConfirm(
                activeApp,
                `${activeApp} Feed`,
                draftMessage || searchQuery || "New post draft"
              )
            }
            className="w-full py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white"
          >
            Publish Post (Requires Confirmation)
          </button>
        </div>
      </div>
    );
  }

  // Settings
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
        Android Quick Settings
      </p>
      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setWifiOn((v) => !v)}
          className="w-full flex items-center justify-between p-3 text-xs"
        >
          <span>Wi-Fi</span>
          <span className="font-medium text-cyan-600 dark:text-cyan-400">
            {wifiOn ? "Connected" : "Off"}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setBtOn((v) => !v)}
          className="w-full flex items-center justify-between p-3 text-xs"
        >
          <span>Bluetooth</span>
          <span className="font-medium text-cyan-600 dark:text-cyan-400">
            {btOn ? "On" : "Off"}
          </span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between p-3 text-xs"
        >
          <span>Display Theme</span>
          <span className="font-medium text-cyan-600 dark:text-cyan-400">
            {darkTheme ? "Dark" : "Light"}
          </span>
        </button>
        <div className="flex items-center justify-between p-3 text-xs">
          <span>NOVA Accessibility</span>
          <span className="font-medium text-emerald-600 dark:text-emerald-400">
            {accessibilityEnabled ? "Enabled" : "Disabled"}
          </span>
        </div>
      </div>
    </div>
  );
}
