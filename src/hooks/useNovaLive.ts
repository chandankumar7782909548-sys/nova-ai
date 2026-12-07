import { useCallback, useEffect, useRef, useState } from "react";
import type { LanguageMode } from "../types/nova";

export type LiveStatus = "disconnected" | "connecting" | "listening" | "speaking" | "reconnecting" | "error";

export interface LiveToolCallPayload {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

interface UseNovaLiveOptions {
  language: LanguageMode;
  voiceName: string;
  memorySummary: string;
  screenSummary: string;
  micPermissionGranted: boolean;
  onTranscript: (speaker: "Boss Chandan" | "NOVA", text: string) => void;
  onToolCall: (call: LiveToolCallPayload) => Promise<Record<string, unknown>>;
  onError: (msg: string) => void;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const pcm = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(pcm.buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const pcm = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    float32[i] = pcm[i] / 32768;
  }
  return float32;
}

export function useNovaLive(options: UseNovaLiveOptions) {
  const [status, setStatus] = useState<LiveStatus>("disconnected");
  const [amplitude, setAmplitude] = useState(0);
  const [screenSharing, setScreenSharing] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenTimerRef = useRef<number | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const shouldReconnectRef = useRef(false);
  const reconnectCountRef = useRef(0);
  const optionsRef = useRef(options);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const clearOutputQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  }, []);

  const playPcm24Chunk = useCallback((base64: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const samples = base64Pcm16ToFloat32(base64);
    if (samples.length === 0) return;

    // Compute playback amplitude for orb reactivity
    let sum = 0;
    for (let i = 0; i < samples.length; i += 4) {
      sum += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sum / Math.max(1, samples.length / 4));
    setAmplitude(Math.min(1, rms * 3.5));

    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.015, nextStartTimeRef.current);
    src.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(src);
    src.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== src);
      if (activeSourcesRef.current.length === 0) {
        setStatus((prev) => (prev === "speaking" ? "listening" : prev));
      }
    };
  }, []);

  const stopScreenShare = useCallback(() => {
    if (screenTimerRef.current !== null) {
      clearInterval(screenTimerRef.current);
      screenTimerRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setScreenSharing(false);
  }, []);

  const cleanupAudioAndSocket = useCallback(() => {
    stopScreenShare();
    clearOutputQueue();
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.send(JSON.stringify({ type: "stop" }));
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setAmplitude(0);
  }, [clearOutputQueue, stopScreenShare]);

  const disconnect = useCallback(() => {
    shouldReconnectRef.current = false;
    reconnectCountRef.current = 0;
    cleanupAudioAndSocket();
    setStatus("disconnected");
  }, [cleanupAudioAndSocket]);

  const connect = useCallback(async () => {
    if (!optionsRef.current.micPermissionGranted) {
      optionsRef.current.onError(
        "Microphone permission is disabled in the Permission Dashboard. Please grant Microphone access first."
      );
      return;
    }

    cleanupAudioAndSocket();
    shouldReconnectRef.current = true;
    setStatus(reconnectCountRef.current > 0 ? "reconnecting" : "connecting");

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = micStream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      const proto = window.location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${window.location.host}/api/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "init",
            language: optionsRef.current.language,
            voiceName: optionsRef.current.voiceName,
            memorySummary: optionsRef.current.memorySummary,
            screenSummary: optionsRef.current.screenSummary,
          })
        );
      };

      ws.onmessage = async (event) => {
        const msg = JSON.parse(event.data) as {
          type: string;
          data?: string;
          text?: string;
          message?: string;
          id?: string;
          name?: string;
          args?: Record<string, unknown>;
        };

        if (msg.type === "ready") {
          reconnectCountRef.current = 0;
          setStatus("listening");

          const source = inputCtx.createMediaStreamSource(micStream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          processor.onaudioprocess = (audioEvent) => {
            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
            const channel = audioEvent.inputBuffer.getChannelData(0);
            let sum = 0;
            for (let i = 0; i < channel.length; i += 8) {
              sum += channel[i] * channel[i];
            }
            const rms = Math.sqrt(sum / Math.max(1, channel.length / 8));
            setAmplitude((prev) => Math.max(prev * 0.7, Math.min(1, rms * 4.5)));

            wsRef.current.send(
              JSON.stringify({
                type: "audio",
                data: float32ToPcm16Base64(channel),
              })
            );
          };

          source.connect(processor);
          processor.connect(inputCtx.destination);
        } else if (msg.type === "audio" && msg.data) {
          setStatus("speaking");
          playPcm24Chunk(msg.data);
        } else if (msg.type === "interrupted") {
          clearOutputQueue();
          setStatus("listening");
        } else if (msg.type === "input_transcript" && msg.text) {
          optionsRef.current.onTranscript("Boss Chandan", msg.text);
        } else if (msg.type === "output_transcript" && msg.text) {
          optionsRef.current.onTranscript("NOVA", msg.text);
        } else if (msg.type === "tool_call" && msg.id && msg.name) {
          const result = await optionsRef.current.onToolCall({
            id: msg.id,
            name: msg.name,
            args: msg.args ?? {},
          });
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: "tool_result",
                id: msg.id,
                name: msg.name,
                response: result,
              })
            );
          }
        } else if (msg.type === "error") {
          optionsRef.current.onError(msg.message || "Live voice error");
          setStatus("error");
        }
      };

      ws.onclose = () => {
        if (shouldReconnectRef.current && reconnectCountRef.current < 3) {
          reconnectCountRef.current += 1;
          setStatus("reconnecting");
          window.setTimeout(() => {
            if (shouldReconnectRef.current) {
              connect();
            }
          }, 1200 * reconnectCountRef.current);
        } else if (shouldReconnectRef.current) {
          setStatus("error");
        }
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Microphone access failed";
      optionsRef.current.onError(msg);
      cleanupAudioAndSocket();
      setStatus("error");
    }
  }, [cleanupAudioAndSocket, clearOutputQueue, playPcm24Chunk]);

  const startScreenShare = useCallback(async () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      optionsRef.current.onError("Start Live Voice first before sharing screen frames.");
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 1 },
        audio: false,
      });
      screenStreamRef.current = displayStream;
      setScreenSharing(true);

      const video = document.createElement("video");
      video.srcObject = displayStream;
      await video.play();

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      displayStream.getVideoTracks()[0].onended = () => {
        stopScreenShare();
      };

      screenTimerRef.current = window.setInterval(() => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !ctx) return;
        const w = Math.min(720, video.videoWidth || 720);
        const h = Math.round(((video.videoHeight || 480) / (video.videoWidth || 720)) * w);
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(video, 0, 0, w, h);
        const jpegB64 = canvas.toDataURL("image/jpeg", 0.65).split(",")[1];
        wsRef.current.send(JSON.stringify({ type: "screen_frame", data: jpegB64 }));
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Screen sharing consent cancelled.";
      optionsRef.current.onError(msg);
      stopScreenShare();
    }
  }, [stopScreenShare]);

  useEffect(() => {
    return () => {
      shouldReconnectRef.current = false;
      cleanupAudioAndSocket();
    };
  }, [cleanupAudioAndSocket]);

  return {
    status,
    amplitude,
    screenSharing,
    connect,
    disconnect,
    startScreenShare,
    stopScreenShare,
  };
}
