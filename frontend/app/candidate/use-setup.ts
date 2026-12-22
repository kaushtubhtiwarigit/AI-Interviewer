"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SyntheticEvent,
} from "react";
import { apiUrl } from "../api-client";
const closingContexts = new WeakSet<AudioContext>();
function closeAudio(context: AudioContext | null) {
  if (!context || context.state === "closed" || closingContexts.has(context))
    return;
  closingContexts.add(context);
  void context.close().catch(() => {});
}
export function useSetup(id: string) {
  const [mic, setMic] = useState(false),
    [camera, setCamera] = useState(false),
    [fullscreen, setFullscreen] = useState(false),
    [heard, setHeard] = useState(false);
  const [level, setLevel] = useState(0),
    [noise, setNoise] = useState(""),
    [connection, setConnection] = useState("");
  const [checking, setChecking] = useState(""),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [played, setPlayed] = useState(false),
    [playing, setPlaying] = useState(false),
    [failures, setFailures] = useState(0),
    [sink, setSink] = useState("");
  const [micId, setMicId] = useState(""),
    [cameraId, setCameraId] = useState("");
  const [micStream, setMicStream] = useState<MediaStream | null>(null),
    [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [fullscreenRequired, setFullscreenRequired] = useState(false);
  const mounted = useRef(true),
    streams = useRef<MediaStream[]>([]),
    audio = useRef<AudioContext | null>(null),
    micAudio = useRef<AudioContext | null>(null),
    passedMic = useRef(false);
  const bindVideo = useCallback(
    (node: HTMLVideoElement | null) => {
      if (node) node.srcObject = cameraStream;
    },
    [cameraStream],
  );
  const onVideoPlaying = (event: SyntheticEvent<HTMLVideoElement>) => {
    if (event.currentTarget.videoWidth > 0 && cameraStream?.active)
      setCamera(true);
  };
  const setError = (key: string, message: string) =>
    setErrors((old) => ({ ...old, [key]: message }));
  useEffect(() => {
    mounted.current = true;
    const ownedStreams = streams.current;
    return () => {
      mounted.current = false;
      ownedStreams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      closeAudio(audio.current);
      closeAudio(micAudio.current);
    };
  }, []);
  useEffect(() => {
    const change = () => {
      setFullscreen(!!document.fullscreenElement);
      if (document.fullscreenElement) setFullscreenRequired(true);
    };
    document.addEventListener("fullscreenchange", change);
    if (document.fullscreenElement) queueMicrotask(change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    if (!micStream) return;
    const context = micAudio.current || new AudioContext(),
      analyser = context.createAnalyser();
    void context.resume();
    context.createMediaStreamSource(micStream).connect(analyser);
    const values = new Float32Array(analyser.fftSize);
    let frame = 0,
      voiced = 0,
      last = performance.now(),
      noiseStart = 0,
      warned = false;
    const samples: number[] = [];
    const start = performance.now();
    function update() {
      analyser.getFloatTimeDomainData(values);
      const rms = Math.sqrt(
        values.reduce((s, v) => s + v * v, 0) / values.length,
      );
      const now = performance.now();
      setLevel(Math.min(100, rms * 500));
      if (!passedMic.current) {
        voiced =
          rms > 0.012
            ? voiced + Math.min(now - last, 100)
            : Math.max(0, voiced - 20);
        if (voiced >= 1000) {
          passedMic.current = true;
          setMic(true);
          setChecking("");
          setError("microphone", "");
          noiseStart = now;
        } else if (!warned && now - start > 8000) {
          warned = true;
          setError(
            "microphone",
            "Your microphone seems silent. Unmute it, check the selected input, and say a few words.",
          );
        }
      } else if (!noiseStart) noiseStart = now;
      if (noiseStart && now - noiseStart < 3000) samples.push(rms);
      else if (samples.length) {
        samples.sort((a, b) => a - b);
        const ambient = samples[Math.floor(samples.length * 0.25)];
        setNoise(
          ambient > 0.06
            ? "Too noisy"
            : ambient > 0.015
              ? "Some noise"
              : "Quiet",
        );
        samples.length = 0;
        noiseStart = Infinity;
      }
      last = now;
      frame = requestAnimationFrame(update);
    }
    update();
    return () => {
      cancelAnimationFrame(frame);
      closeAudio(context);
    };
  }, [micStream]);
  useEffect(() => {
    if (!mic) return;
    let cancelled = false;
    (async () => {
      const times: number[] = [];
      try {
        for (let i = 0; i < 3; i++) {
          const start = performance.now();
          const response = await fetch(apiUrl + "/health", {
            cache: "no-store",
            signal: AbortSignal.timeout(3000),
          });
          if (!response.ok) throw Error();
          times.push(performance.now() - start);
        }
        const latency = Math.round(
          times.reduce((a, b) => a + b) / times.length,
        );
        if (!cancelled)
          setConnection(
            `${latency < 200 ? "Good" : latency < 600 ? "Fair" : "Poor"} · ${latency} ms`,
          );
      } catch {
        if (!cancelled)
          setConnection("Poor · connection unavailable. Check your network.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mic]);
  async function allow(kind: "microphone" | "camera", deviceId = "") {
    if (kind === "camera" && !passedMic.current) return;
    setError(kind, "");
    setChecking(kind);
    if (kind === "microphone") {
      setMic(false);
      passedMic.current = false;
      setNoise("");
      setHeard(false);
    } else setCamera(false);
    let expired = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (kind === "microphone") {
        closeAudio(micAudio.current);
        micAudio.current = new AudioContext();
        // Unlock Web Audio in the permission button's user gesture, including Safari.
        void micAudio.current.resume();
      }
      if (!navigator.mediaDevices?.getUserMedia)
        throw Error("Use HTTPS and a browser that supports device access.");
      const pending = navigator.mediaDevices.getUserMedia(
        kind === "microphone"
          ? { audio: deviceId ? { deviceId: { exact: deviceId } } : true }
          : { video: deviceId ? { deviceId: { exact: deviceId } } : true },
      );
      pending.then(
        (s) => {
          if (expired || !mounted.current)
            s.getTracks().forEach((t) => t.stop());
        },
        () => {},
      );
      const stream = await Promise.race([
        pending,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            expired = true;
            reject(
              Error(
                "The device did not respond. Check the browser prompt and try again.",
              ),
            );
          }, 20000);
        }),
      ]);
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streams.current.push(stream);
      stream.getTracks().forEach((t) => {
        t.onended = () => {
          if (kind === "microphone") {
            setMic(false);
            passedMic.current = false;
          } else setCamera(false);
          setError(kind, "Device disconnected. Reconnect it and try again.");
        };
      });
      if (kind === "microphone") {
        micStream?.getTracks().forEach((t) => {
          t.onended = null;
          t.stop();
        });
        setMicStream(stream);
        setMicId(deviceId);
      } else {
        cameraStream?.getTracks().forEach((t) => {
          t.onended = null;
          t.stop();
        });
        setCameraStream(stream);
        setCameraId(deviceId);
        setChecking("");
      }
      setDevices(await navigator.mediaDevices.enumerateDevices());
    } catch (e) {
      if (kind === "microphone") closeAudio(micAudio.current);
      setChecking("");
      setError(
        kind,
        `${e instanceof Error ? e.message : "Device access failed."} ${/Firefox/i.test(navigator.userAgent) ? "Firefox: click the permission icon beside the address bar and clear the blocked permission." : /Safari/i.test(navigator.userAgent) && !/Chrome/i.test(navigator.userAgent) ? "Safari: open Settings for This Website and allow access." : "Click the lock or site controls icon in the address bar, open Site settings, and allow access."} Then try again.`,
      );
    } finally {
      clearTimeout(timer);
    }
  }
  async function enterFullscreen() {
    setError("fullscreen", "");
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      setError(
        "fullscreen",
        "Full screen was blocked. Use the button to try again in a supported desktop browser.",
      );
    }
  }
  async function playSample() {
    setError("speaker", "");
    setPlaying(true);
    setPlayed(false);
    try {
      const context = new AudioContext();
      audio.current = context;
      await context.resume();
      const output = context as AudioContext & {
        setSinkId?: (id: string) => Promise<void>;
      };
      if (sink && output.setSinkId) await output.setSinkId(sink);
      for (let i = 0; i < 2; i++) {
        const tone = context.createOscillator(),
          gain = context.createGain(),
          at = context.currentTime + i * 0.8;
        tone.type = "sine";
        tone.frequency.value = i ? 659.25 : 523.25;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(0.065, at + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.95);
        tone.connect(gain).connect(context.destination);
        tone.start(at);
        tone.stop(at + 1);
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await context.close();
      if (mounted.current) {
        setPlaying(false);
        setPlayed(true);
      }
    } catch {
      setPlaying(false);
      setError(
        "speaker",
        "Could not play audio. Check your output device and try again.",
      );
    }
  }
  const active = !mic ? 0 : !camera ? 1 : !fullscreen ? 2 : !heard ? 3 : 4;
  const ready = mic && camera && fullscreen && heard;
  useEffect(() => {
    if (ready)
      sessionStorage.setItem(
        `setup:${id}`,
        JSON.stringify({
          checkedAt: new Date().toISOString(),
          micId,
          cameraId,
        }),
      );
  }, [ready, id, micId, cameraId]);
  return {
    mic,
    camera,
    fullscreen,
    heard,
    setHeard,
    level,
    noise,
    connection,
    checking,
    errors,
    devices,
    played,
    playing,
    failures,
    setFailures,
    sink,
    setSink,
    micId,
    cameraId,
    bindVideo,
    onVideoPlaying,
    cameraStream,
    allow,
    enterFullscreen,
    playSample,
    active,
    ready,
    fullscreenRequired,
  };
}
