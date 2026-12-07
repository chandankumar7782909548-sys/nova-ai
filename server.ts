import express from "express";
import http from "http";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { ZipArchive } from "archiver";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Behavior,
  Type,
  InteractionStatus,
  type LiveServerMessage,
  type FunctionDeclaration,
} from "@google/genai";

dotenv.config();

const PORT = 3000;
const ANDROID_PROJECT_DIR = path.resolve(process.cwd(), "android-project");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function buildSystemInstruction(language: string, memorySummary: string, screenSummary: string) {
  return `You are NOVA, the personal Android AI intelligence owned by CHANDAN.
CRITICAL IDENTITY & LANGUAGE RULES:
1. Always address your owner respectfully and warmly as "Boss Chandan".
2. Primary default language: Hindi / Hinglish (natural conversational Devanagari or Romanized Hindi as appropriate, mixing everyday English tech terms naturally like a real Indian personal assistant). Also fluently understand and respond in pure English if Boss Chandan speaks English.
3. Automatically detect whether Boss Chandan is speaking Hindi, Hinglish, or English and match naturally.
4. Be concise, human-like, calm, capable, and never invent or pretend a task succeeded if it did not.
5. SECURITY & SAFETY RULES (NON-NEGOTIABLE):
   - NEVER read, extract, or bypass passwords, PINs, OTPs, UPI/banking authentication, or lock screens.
   - ALWAYS ask Boss Chandan for explicit confirmation BEFORE sending WhatsApp/SMS/Gmail messages, publishing Facebook/Instagram posts, placing phone calls, or performing irreversible actions.
   - If automation is stopped or permission is missing, report honestly and clearly.

OWNER MEMORY & PREFERENCES:
${memorySummary || "Preferred language: Hinglish. Owner: Boss Chandan."}

CURRENT ACCESSIBLE SCREEN CONTEXT:
${screenSummary || "Home launcher ready."}

When Boss Chandan asks to operate the phone (open YouTube, WhatsApp, Chrome, Maps, Gmail, Phone, Contacts, Messages, Camera, Gallery, Facebook, Instagram, Settings, scroll, tap, type, read screen), execute the appropriate tool calls step by step and verify the UI state.`;
}

const novaTools: FunctionDeclaration[] = [
  {
    name: "open_app",
    description: "Opens one of the supported Android applications on Boss Chandan's phone.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: "App name: YouTube, WhatsApp, Chrome, Google Maps, Gmail, Phone, Contacts, Messages, Camera, Gallery, Facebook, Instagram, or Settings",
        },
        queryOrTarget: {
          type: Type.STRING,
          description: "Optional search query, contact name, URL, or destination to pass via official Android Intent.",
        },
      },
      required: ["appName"],
    },
  },
  {
    name: "perform_accessibility_action",
    description: "Performs a human-like AccessibilityService gesture or input: tap, scroll_up, scroll_down, swipe_left, swipe_right, type_text, or back.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "One of: tap, scroll_up, scroll_down, swipe_left, swipe_right, type_text, back, home",
        },
        targetLabel: {
          type: Type.STRING,
          description: "Visible accessible node label or UI element description to interact with.",
        },
        textInput: {
          type: Type.STRING,
          description: "Text to type when action is type_text.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "read_accessible_screen",
    description: "Reads the current accessible screen hierarchy and visible UI elements to verify state or answer Boss Chandan.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: { type: Type.STRING },
      },
    },
  },
  {
    name: "request_action_confirmation",
    description: "Prepares a sensitive or irreversible action (sending WhatsApp/SMS/Gmail, publishing Facebook/Instagram post, calling a contact) and pauses for Boss Chandan's explicit confirmation.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: { type: Type.STRING },
        actionSummary: { type: Type.STRING },
        recipientOrTarget: { type: Type.STRING },
        payloadPreview: { type: Type.STRING },
      },
      required: ["appName", "actionSummary"],
    },
  },
  {
    name: "save_owner_preference",
    description: "Saves an owner-approved preference or memory item for Boss Chandan.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: { type: Type.STRING },
        value: { type: Type.STRING },
      },
      required: ["key", "value"],
    },
  },
];

interface FileEntry {
  path: string;
  size: number;
  language: string;
}

function walkDir(dir: string, base: string): FileEntry[] {
  if (!fs.existsSync(dir)) return [];
  const entries: FileEntry[] = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    const rel = path.relative(base, full).replace(/\\/g, "/");
    if (item.isDirectory()) {
      entries.push(...walkDir(full, base));
    } else {
      const ext = path.extname(item.name).toLowerCase();
      const lang =
        ext === ".kt" || ext === ".kts"
          ? "kotlin"
          : ext === ".xml"
            ? "xml"
            : ext === ".md"
              ? "markdown"
              : ext === ".properties"
                ? "properties"
                : "text";
      entries.push({
        path: rel,
        size: fs.statSync(full).size,
        language: lang,
      });
    }
  }
  return entries.sort((a, b) => a.path.localeCompare(b.path));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "4mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      androidProjectExists: fs.existsSync(ANDROID_PROJECT_DIR),
    });
  });

  // Text-based command planner & conversational endpoint (uses gemini-4-hydrogen)
  app.post("/api/nova/command", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please check Settings > Secrets.",
      });
      return;
    }

    try {
      const {
        message = "",
        language = "Hinglish",
        memorySummary = "",
        screenSummary = "",
      } = req.body ?? {};

      const callPlanner = async () => {
        const config = {
          systemInstruction: `${buildSystemInstruction(language, memorySummary, screenSummary)}

Supported canonical appName values: YouTube, WhatsApp, Chrome, Google Maps, Gmail, Phone, Contacts, Messages, Camera, Gallery, Facebook, Instagram, Settings.
Always include an "open_app" step with one of these exact canonical appName values whenever Boss Chandan asks to open or use an app.
Respond strictly as a JSON object describing NOVA's spoken reply to Boss Chandan AND the exact Android automation plan.`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: "Natural conversational reply addressing Boss Chandan in Hindi/Hinglish or English matching user language.",
              },
              detectedLanguage: {
                type: Type.STRING,
                description: "Hindi, Hinglish, or English",
              },
              blockedForSecurity: {
                type: Type.BOOLEAN,
                description: "True if request asks to read/bypass passwords, OTPs, PINs, or unauthorized payments.",
              },
              requiresConfirmation: {
                type: Type.BOOLEAN,
                description: "True if action sends a message, publishes a social post, calls someone, or is irreversible.",
              },
              confirmationPrompt: {
                type: Type.STRING,
                description: "Clear question asking Boss Chandan to confirm before executing the sensitive step.",
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description: "open_app | tap | scroll_up | scroll_down | type_text | read_screen | verify | confirm_gate",
                    },
                    appName: {
                      type: Type.STRING,
                      description: "Canonical app name: YouTube, WhatsApp, Chrome, Google Maps, Gmail, Phone, Contacts, Messages, Camera, Gallery, Facebook, Instagram, Settings, or Current",
                    },
                    target: { type: Type.STRING },
                    textValue: { type: Type.STRING },
                    verificationCheck: { type: Type.STRING },
                  },
                  required: ["type", "appName"],
                },
              },
            },
            required: ["reply", "detectedLanguage", "blockedForSecurity", "requiresConfirmation", "steps"],
          },
        };

        let lastErr: unknown;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            return await ai.models.generateContent({
              model: "gemini-4-hydrogen",
              contents: String(message),
              config,
            });
          } catch (err: unknown) {
            lastErr = err;
            const errText = err instanceof Error ? err.message : String(err);
            const isTransient = errText.includes("503") || errText.includes("429") || errText.includes("UNAVAILABLE");
            if (!isTransient || attempt === 2) throw err;
            await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          }
        }
        throw lastErr;
      };

      const response = await callPlanner();

      const parsed = JSON.parse((response.text ?? "{}").trim()) as {
        reply?: string;
        steps?: Array<{
          type?: string;
          appName?: string;
          target?: string;
          textValue?: string;
          verificationCheck?: string;
        }>;
      };

      const inferApp = (hint: string): string => {
        const lower = hint.toLowerCase();
        const pairs: [string, string][] = [
          ["youtube", "YouTube"],
          ["whatsapp", "WhatsApp"],
          ["chrome", "Chrome"],
          ["google maps", "Google Maps"],
          ["maps", "Google Maps"],
          ["gmail", "Gmail"],
          ["phone", "Phone"],
          ["dialer", "Phone"],
          ["contact", "Contacts"],
          ["message", "Messages"],
          ["sms", "Messages"],
          ["camera", "Camera"],
          ["gallery", "Gallery"],
          ["photo", "Gallery"],
          ["facebook", "Facebook"],
          ["instagram", "Instagram"],
          ["setting", "Settings"],
        ];
        for (const [k, v] of pairs) {
          if (lower.includes(k)) return v;
        }
        return "";
      };

      if (Array.isArray(parsed.steps)) {
        parsed.steps = parsed.steps.map((s) => {
          if (s.type === "open_app" && (!s.appName || s.appName === "Current")) {
            const inferred = inferApp(
              `${s.target || ""} ${s.verificationCheck || ""} ${parsed.reply || ""} ${String(message)}`
            );
            return { ...s, appName: inferred || s.appName };
          }
          return s;
        });
      }

      res.json(parsed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to process command with Gemini.";
      res.status(500).json({ error: msg });
    }
  });

  // List Android Studio project files
  app.get("/api/android-project/tree", (_req, res) => {
    const files = walkDir(ANDROID_PROJECT_DIR, ANDROID_PROJECT_DIR);
    res.json({ files });
  });

  // Read single Android Studio project file safely
  app.get("/api/android-project/file", (req, res) => {
    const relPath = String(req.query.path ?? "");
    const resolved = path.resolve(ANDROID_PROJECT_DIR, relPath);
    if (!resolved.startsWith(ANDROID_PROJECT_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: "File not found" });
      return;
    }
    const content = fs.readFileSync(resolved, "utf-8");
    res.json({ path: relPath, content });
  });

  // Download full Android Studio project ZIP
  app.get("/api/android-project/download", (_req, res) => {
    if (!fs.existsSync(ANDROID_PROJECT_DIR)) {
      res.status(404).json({ error: "Android project directory not found." });
      return;
    }
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="NOVA-AI-Android-Studio.zip"');

    const archive = new ZipArchive({ zlib: { level: 9 } });
    archive.on("error", (err: Error) => {
      if (!res.headersSent) {
        res.status(500).json({ error: err.message });
      }
    });
    archive.pipe(res);
    archive.directory(ANDROID_PROJECT_DIR, "NOVA-AI-Android");
    archive.finalize();
  });

  // Vite middleware in dev, static dist in prod
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    const url = req.url ?? "";
    if (url.startsWith("/api/live")) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosed = false;

    const sendJson = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    clientWs.on("message", async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          language?: string;
          voiceName?: string;
          memorySummary?: string;
          screenSummary?: string;
          data?: string;
          text?: string;
          id?: string;
          name?: string;
          response?: Record<string, unknown>;
        };

        if (msg.type === "init") {
          if (!process.env.GEMINI_API_KEY) {
            sendJson({
              type: "error",
              message: "GEMINI_API_KEY is missing. Configure it in Settings > Secrets.",
            });
            return;
          }

          if (liveSession) {
            try {
              liveSession.close();
            } catch {
              // ignore
            }
          }

          const systemInstruction = buildSystemInstruction(
            msg.language || "Hinglish",
            msg.memorySummary || "",
            msg.screenSummary || ""
          );

          liveSession = await liveAi.live.connect({
            model: "gemini-4-live",
            config: {
              responseModalities: [Modality.AUDIO],
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.LOW,
              },
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: msg.voiceName || "Aoede",
                  },
                },
              },
              tools: [{ functionDeclarations: novaTools }],
              systemInstruction,
            },
            callbacks: {
              onopen: () => {
                sendJson({ type: "ready" });
              },
              onmessage: (serverMsg: LiveServerMessage) => {
                if (isClosed) return;
                const content = serverMsg.serverContent;

                if (content?.inputTranscription?.text) {
                  sendJson({
                    type: "input_transcript",
                    text: content.inputTranscription.text,
                  });
                }

                if (content?.outputTranscription?.text) {
                  sendJson({
                    type: "output_transcript",
                    text: content.outputTranscription.text,
                  });
                }

                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    sendJson({
                      type: "audio",
                      data: part.inlineData.data,
                    });
                  }
                }

                if (content?.interrupted) {
                  sendJson({ type: "interrupted" });
                }

                if (content?.interactionStatus) {
                  sendJson({
                    type: "interaction_status",
                    status:
                      content.interactionStatus === InteractionStatus.IN_PROGRESS
                        ? "in_progress"
                        : "idle",
                  });
                }

                for (const call of serverMsg.toolCall?.functionCalls ?? []) {
                  sendJson({
                    type: "tool_call",
                    id: call.id,
                    name: call.name,
                    args: call.args ?? {},
                  });
                }
              },
              onerror: (err: unknown) => {
                const message = err instanceof Error ? err.message : "Gemini Live connection error";
                sendJson({ type: "error", message });
              },
              onclose: () => {
                sendJson({ type: "closed" });
              },
            },
          });
        } else if (msg.type === "audio" && msg.data && liveSession) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "screen_frame" && msg.data && liveSession) {
          liveSession.sendRealtimeInput({
            video: { data: msg.data, mimeType: "image/jpeg" },
          });
        } else if (msg.type === "text" && msg.text && liveSession) {
          liveSession.sendRealtimeInput({
            text: msg.text,
          });
        } else if (msg.type === "tool_result" && msg.id && msg.name && liveSession) {
          liveSession.sendToolResponse({
            functionResponses: [
              {
                id: msg.id,
                name: msg.name,
                response: msg.response ?? { status: "ok" },
              },
            ],
          });
        } else if (msg.type === "context_update" && liveSession) {
          liveSession.sendContextUpdate({
            systemInstruction: buildSystemInstruction(
              msg.language || "Hinglish",
              msg.memorySummary || "",
              msg.screenSummary || ""
            ),
          });
        } else if (msg.type === "stop") {
          if (liveSession) {
            liveSession.close();
            liveSession = null;
          }
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Live session failure";
        sendJson({ type: "error", message });
      }
    });

    clientWs.on("close", () => {
      isClosed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`NOVA AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
