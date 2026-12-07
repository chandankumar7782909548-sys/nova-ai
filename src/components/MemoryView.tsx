import { useState } from "react";
import { Pencil, Trash2, Check, X } from "lucide-react";
import type { MemoryItem, SupportedApp } from "../types/nova";

interface MemoryViewProps {
  memories: MemoryItem[];
  frequentApps: Record<string, number>;
  onAddMemory: (key: string, value: string, category: MemoryItem["category"]) => void;
  onUpdateMemory: (id: string, key: string, value: string) => void;
  onDeleteMemory: (id: string) => void;
}

export function MemoryView({
  memories,
  frequentApps,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
}: MemoryViewProps) {
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newCategory, setNewCategory] = useState<MemoryItem["category"]>("Preference");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editKey, setEditKey] = useState("");
  const [editValue, setEditValue] = useState("");

  const sortedApps = Object.entries(frequentApps)
    .filter(([name]) => name !== "Launcher")
    .sort((a, b) => b[1] - a[1]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;
    onAddMemory(newKey.trim(), newValue.trim(), newCategory);
    setNewKey("");
    setNewValue("");
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Boss Chandan Personal Memory
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Owner-approved preferences, language style, and frequently used apps injected into NOVA's live context.
        </p>
      </div>

      {/* Frequent Apps */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Frequently Used Applications
        </h3>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600 dark:text-slate-400">
          {sortedApps.length === 0 ? (
            <span>No app launches recorded yet.</span>
          ) : (
            sortedApps.map(([app, count], idx) => (
              <span key={app} className="tabular-nums">
                {idx > 0 && <span className="mr-4 text-slate-400">·</span>}
                <strong className="font-medium text-slate-900 dark:text-slate-100">
                  {app as SupportedApp}
                </strong>{" "}
                ({count})
              </span>
            ))
          )}
        </div>
      </div>

      {/* Add Memory Form */}
      <form
        onSubmit={handleAdd}
        className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <input
          type="text"
          value={newKey}
          onChange={(e) => setNewKey(e.target.value)}
          placeholder="Preference title (e.g. Morning News)"
          className="md:col-span-3 px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        />
        <input
          type="text"
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="Instruction for NOVA (e.g. Open YouTube Hindi tech channels)"
          className="md:col-span-5 px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        />
        <select
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as MemoryItem["category"])}
          className="md:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        >
          <option value="Preference">Preference</option>
          <option value="Language">Language</option>
          <option value="App Habit">App Habit</option>
          <option value="Security">Security</option>
          <option value="Identity">Identity</option>
        </select>
        <button
          type="submit"
          className="md:col-span-2 px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white transition-colors whitespace-nowrap shrink-0"
        >
          Save Memory
        </button>
      </form>

      {/* Memory List */}
      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {memories.map((item) => {
          const isEditing = editingId === item.id;
          return (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5"
            >
              {isEditing ? (
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={editKey}
                    onChange={(e) => setEditKey(e.target.value)}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.key}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {item.category} · Updated {item.updatedAt}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{item.value}</p>
                </div>
              )}

              <div className="flex items-center gap-2 shrink-0">
                {isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateMemory(item.id, editKey, editValue);
                        setEditingId(null);
                      }}
                      aria-label="Save edit"
                      className="p-2 rounded-lg text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel edit"
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setEditKey(item.key);
                        setEditValue(item.value);
                      }}
                      aria-label={`Edit ${item.key}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMemory(item.id)}
                      aria-label={`Delete ${item.key}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
