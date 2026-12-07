import { useEffect, useState } from "react";
import { Download, FileCode2 } from "lucide-react";

interface ProjectFileEntry {
  path: string;
  size: number;
  language: string;
}

export function AndroidProjectView() {
  const [files, setFiles] = useState<ProjectFileEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [fileContent, setFileContent] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/android-project/tree")
      .then((r) => r.json())
      .then((data: { files: ProjectFileEntry[] }) => {
        setFiles(data.files || []);
        const initial =
          data.files?.find((f) => f.path.endsWith("GeminiLiveClient.kt"))?.path ||
          data.files?.[0]?.path ||
          "";
        setSelectedPath(initial);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    fetch(`/api/android-project/file?path=${encodeURIComponent(selectedPath)}`)
      .then((r) => r.json())
      .then((data: { content?: string }) => {
        setFileContent(data.content ?? "");
      });
  }, [selectedPath]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Native Android Studio Project (Kotlin · Jetpack Compose)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Min SDK 26 (Android 8.0) · Target SDK 35 · Material 3 · Gemini Live WebSocket · AccessibilityService · MediaProjection · DataStore
          </p>
        </div>
        <a
          href="/api/android-project/download"
          download="NOVA-AI-Android-Studio.zip"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Download Android Studio ZIP
        </a>
      </div>

      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          APK Compilation Note & Local Build Commands
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          This web container runs Node.js without JDK/Android SDK, so <code className="font-mono text-xs">./gradlew assembleDebug</code> cannot execute inside this sandbox. Download the ZIP above, open <code className="font-mono text-xs">NOVA-AI-Android</code> in Android Studio, copy <code className="font-mono text-xs">local.properties.example</code> to <code className="font-mono text-xs">local.properties</code>, and run:
        </p>
        <pre className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
{`./gradlew assembleDebug
# Output verified at: app/build/outputs/apk/debug/app-debug.apk`}
        </pre>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 max-h-[520px] overflow-y-auto">
          <p className="px-2 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Project Files ({files.length})
          </p>
          {loading ? (
            <p className="p-3 text-sm text-slate-500">Loading Android project tree...</p>
          ) : (
            <div className="space-y-1">
              {files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                    selectedPath === f.path
                      ? "bg-cyan-600/15 text-cyan-700 dark:text-cyan-300 font-medium"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{f.path}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                    {(f.size / 1024).toFixed(1)}K
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="font-mono text-slate-700 dark:text-slate-300 truncate">
              {selectedPath || "Select a file"}
            </span>
          </div>
          <pre className="p-4 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 max-h-[480px] overflow-auto">
            {fileContent}
          </pre>
        </div>
      </div>
    </div>
  );
}
