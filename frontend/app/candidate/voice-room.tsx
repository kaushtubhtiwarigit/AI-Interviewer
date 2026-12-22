"use client";
import { Button } from "../button";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, apiUrl } from "../api-client";
import { requestInterviewDevices } from "../interview-devices";
import InterviewRoom from "../components/InterviewRoom";
import { FullscreenOverlay } from "./candidate-ui";

type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult:
    | ((event: {
        results: { isFinal: boolean; 0: { transcript: string } }[];
        resultIndex: number;
      }) => void)
    | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type Phase =
  | "LOBBY"
  | "GREETING"
  | "ASKING"
  | "LISTENING"
  | "FOLLOW_UP"
  | "TRANSITION"
  | "CLOSING"
  | "ENDED";
type Prepared = { greeting: string; greeting_pcm: string; introduced: boolean };
export default function VoiceRoom() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [fullQuestion, setFullQuestion] = useState("");
  const [questionNumber, setQuestionNumber] = useState(0);
  const [phase, setPhase] = useState<Phase>("LOBBY");
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [topicElapsed, setTopicElapsed] = useState(0);
  const [topicAllotted, setTopicAllotted] = useState(60);
  const [sections, setSections] = useState<string[]>([
    "Introduction",
    "Role experience",
    "Discussion",
    "Wrap-up",
  ]);
  const [interviewInfo, setInterviewInfo] = useState("");
  const [plannedSeconds, setPlannedSeconds] = useState(0);
  const [status, setStatus] = useState("Preparing your interviewer…");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [section, setSection] = useState("Introduction");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [connected, setConnected] = useState(false);
  const [running, setRunning] = useState(false);
  const [development, setDevelopment] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState("");
  const submitting = useRef(false),
    completed = useRef(false);
  const video = useRef<HTMLVideoElement>(null);
  const lobbyStream = useRef<MediaStream | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const cleanup = useRef<() => void>(() => {});
  const micMuted = useRef(false);
  const [fullscreenMissing, setFullscreenMissing] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const fullscreenPaused = useRef(false);
  const pausePlayback = useRef<(paused: boolean) => void>(() => {});
  useEffect(() => {
    const change = () => {
      if (submitting.current || completed.current) return;
      const paused = !document.fullscreenElement;
      fullscreenPaused.current = paused;
      setFullscreenMissing(paused);
      pausePlayback.current(paused);
      if (socket.current?.readyState === WebSocket.OPEN)
        socket.current.send(
          JSON.stringify({
            type: paused ? "fullscreen_pause" : "fullscreen_resume",
          }),
        );
    };
    change();
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  async function restoreFullscreen() {
    try {
      await document.documentElement.requestFullscreen();
      setFullscreenError("");
    } catch {
      setFullscreenError(
        "Full screen was blocked. Try again using this button in a supported browser.",
      );
    }
  }
  const repeatQuestion = useRef<() => void>(() => {});
  const finishAnswer = useRef<() => void>(() => {});
  useEffect(() => () => cleanup.current(), []);
  useEffect(() => {
    let cancelled = false;
    // A lobby preview must never open a new permission prompt out of sequence.
    Promise.all([
      navigator.permissions.query({ name: "microphone" as PermissionName }),
      navigator.permissions.query({ name: "camera" as PermissionName }),
    ])
      .then(([microphone, camera]) => {
        if (
          cancelled ||
          microphone.state !== "granted" ||
          camera.state !== "granted"
        )
          return null;
        return navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      })
      .then((media) => {
        if (!media) return;
        if (cancelled) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        lobbyStream.current = media;
        if (video.current) video.current.srcObject = media;
        setCameraOn(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      lobbyStream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    api(`/interviews/${id}/prepare`, "candidate", { timeoutMs: 12000 })
      .then((result: Prepared) => {
        if (!cancelled) {
          setPrepared(result);
          setStatus("Ready to begin");
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);
  useEffect(() => {
    api("/interviews/" + id, "candidate")
      .then((data) => {
        if (data.status === "completed") {
          router.replace("/candidate/dashboard");
          return;
        }
        setInterviewInfo(data.role);
        if (data.outline?.length) setSections(data.outline);
        setPlannedSeconds(data.duration * 60);
      })
      .catch((e: Error) => setError(e.message));
  }, [id, router]);

  async function start() {
    const controller = new AbortController();
    // Resume the single playback context from the Start button's user gesture.
    const context = new AudioContext({ sampleRate: 16000 });
    pausePlayback.current = (paused) => {
      if (context.state === "closed") return;
      if (paused) {
        void context.suspend();
        window.speechSynthesis?.pause();
      } else {
        void context.resume();
        window.speechSynthesis?.resume();
      }
    };
    cleanup.current = () => {
      controller.abort();
      if (context.state !== "closed") void context.close();
    };
    setError("");
    setNotice("");
    setRunning(true);
    setEnding(false);
    setStatus("Requesting microphone and camera access…");
    try {
      await context.resume();
      let selectedDevices: { micId?: string; cameraId?: string } = {};
      try {
        selectedDevices = JSON.parse(
          sessionStorage.getItem(`setup:${id}`) || "{}",
        );
      } catch {}
      const media = await requestInterviewDevices(
        controller.signal,
        selectedDevices,
      );
      if (video.current) video.current.srcObject = media;
      setCameraOn(true);
      micMuted.current = false;
      cleanup.current = () => {
        controller.abort();
        media.getTracks().forEach((track) => track.stop());
        if (context.state !== "closed") void context.close();
      };
      await context.resume();
      await context.audioWorklet.addModule("/pcm-capture.js");
      if (controller.signal.aborted) return;
      const capture = new AudioWorkletNode(context, "pcm-capture");
      const silence = context.createGain();
      silence.gain.value = 0;
      context
        .createMediaStreamSource(media)
        .connect(capture)
        .connect(silence)
        .connect(context.destination);
      let sequence = 0,
        restored = false,
        previouslyConnected = false,
        stopped = false,
        disposed = false,
        speaking = false;
      let reconnect: ReturnType<typeof setTimeout> | undefined;
      const sources = new Set<AudioBufferSourceNode>();
      let nextPlayback = 0;
      let captionText = "";
      let speechToken = 0;
      let browserUtterance: SpeechSynthesisUtterance | null = null;
      let speechId = "";
      let speechKind = "";
      let savedQuestion = "";
      let listening = false;
      let listenAfter = 0;
      let playbackAcknowledged = false;
      let greetingStarted = false;
      let revealedWords = 0;
      const segments: { start: number; duration: number }[] = [];
      let ttsComplete = false;
      let isDevelopment = false;
      const analyser = context.createAnalyser();
      analyser.connect(context.destination);
      let recognition: Recognition | null = null;
      const pending = new Map<number, ArrayBuffer>();
      let animation = 0;
      function stopAudio() {
        speechToken++;
        speaking = false;
        sources.forEach((source) => {
          source.onended = null;
          source.stop();
        });
        sources.clear();
        cancelAnimationFrame(animation);
        segments.length = 0;
        nextPlayback = 0;
        if (browserUtterance) {
          browserUtterance.onend = null;
          browserUtterance.onerror = null;
          browserUtterance = null;
        }
        window.speechSynthesis?.cancel();
      }
      function finishPlayback(expectedId: string) {
        if (stopped || expectedId !== speechId || playbackAcknowledged) return;
        playbackAcknowledged = true;
        speaking = false;
        cancelAnimationFrame(animation);
        setQuestion(captionText);
        if (speechKind === "greeting") {
          setPhase("TRANSITION");
          setStatus("Preparing your first question");
          socket.current?.send(JSON.stringify({ type: "greeting_finished" }));
        } else {
          listening = speechKind !== "closing";
          listenAfter = context.currentTime + 0.25;
          setPhase(listening ? "LISTENING" : "CLOSING");
          setStatus(listening ? "Listening" : "Finishing your interview…");
          if (speechKind === "reminder" && savedQuestion) {
            setFullQuestion(savedQuestion);
            setQuestion(savedQuestion);
          }
          socket.current?.send(
            JSON.stringify({
              type: "playback_finished",
              speech_id: expectedId,
            }),
          );
        }
      }
      function beginSpeech(text: string, identifier: string, kind: string) {
        stopAudio();
        listening = false;
        playbackAcknowledged = false;
        ttsComplete = false;
        revealedWords = 0;
        speechId = identifier;
        speechKind = kind;
        captionText = text;
        setFullQuestion(text);
        setQuestion("");
        setStatus("Preparing speech");
      }
      function revealPlayback() {
        if (!speaking || stopped) return;
        const played = segments.reduce(
          (sum, segment) =>
            sum +
            Math.max(
              0,
              Math.min(segment.duration, context.currentTime - segment.start),
            ),
          0,
        );
        const total = segments.reduce(
          (sum, segment) => sum + segment.duration,
          0,
        );
        const words = captionText.trim().split(/\s+/);
        const estimate =
          ttsComplete && total > 0
            ? Math.ceil((played / total) * words.length)
            : Math.ceil(played * 2.6);
        revealedWords = Math.max(
          revealedWords,
          Math.min(words.length, estimate),
        );
        setQuestion(words.slice(0, revealedWords).join(" "));
        animation = requestAnimationFrame(revealPlayback);
      }
      function enableDevSpeech() {
        if (recognition) return;
        const browser = window as unknown as {
          SpeechRecognition?: new () => Recognition;
          webkitSpeechRecognition?: new () => Recognition;
        };
        const Constructor =
          browser.SpeechRecognition || browser.webkitSpeechRecognition;
        if (!Constructor) {
          setError(
            "Browser speech recognition is unavailable. Configure Gnani for live transcription.",
          );
          return;
        }
        recognition = new Constructor();
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.lang = "en-IN";
        recognition.onresult = (e) => {
          for (let i = e.resultIndex; i < e.results.length; i++)
            if (
              e.results[i].isFinal &&
              listening &&
              context.currentTime >= listenAfter &&
              !micMuted.current &&
              socket.current?.readyState === WebSocket.OPEN
            ) {
              listening = false;
              socket.current.send(
                JSON.stringify({
                  type: "dev_answer",
                  text: e.results[i][0].transcript,
                }),
              );
            }
        };
        recognition.onend = () => {
          if (!stopped) {
            try {
              recognition?.start();
            } catch {}
          }
        };
        recognition.start();
      }
      function speakDevelopment() {
        const expectedId = speechId;
        if (!window.speechSynthesis) {
          setError(
            "Audio playback is unavailable. Try another browser or retry the connection to hear the interviewer.",
          );
          setStatus("Audio needs attention");
          return;
        }
        // Short sentences avoid long-utterance cutoffs; retain each utterance
        // until it ends so Chromium cannot collect it during playback.
        const sentences = captionText.match(/[^.!?]+[.!?]*/g) || [captionText];
        const token = ++speechToken;
        speaking = true;
        setStatus("Speaking");
        let index = 0,
          offset = 0;
        const speakNext = () => {
          if (stopped || token !== speechToken) return;
          if (index >= sentences.length) {
            browserUtterance = null;
            finishPlayback(expectedId);
            return;
          }
          const sentence = sentences[index++];
          const utterance = new SpeechSynthesisUtterance(sentence.trim());
          browserUtterance = utterance;
          utterance.lang = "en-IN";
          utterance.onend = () => {
            if (stopped || token !== speechToken) return;
            offset += sentence.length;
            setQuestion(captionText.slice(0, offset));
            speakNext();
          };
          utterance.onboundary = (e) => {
            if (stopped || token !== speechToken) return;
            const end = captionText.indexOf(" ", offset + e.charIndex);
            setQuestion(
              captionText.slice(0, end < 0 ? captionText.length : end),
            );
          };
          utterance.onerror = () => {
            if (stopped || token !== speechToken) return;
            browserUtterance = null;
            speaking = false;
            setStatus("Audio needs attention");
            setError(
              "The interviewer’s audio was interrupted. Retry the connection to replay it. Your confirmed answers are saved.",
            );
          };
          window.speechSynthesis.speak(utterance);
        };
        speakNext();
      }
      async function play(data: string, expectedId: string) {
        if (expectedId !== speechId || playbackAcknowledged || stopped) return;
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        if (bytes.length % 2) throw new Error("Invalid speech audio frame");
        const buffer = context.createBuffer(1, bytes.length / 2, 16000);
        const channel = buffer.getChannelData(0);
        const view = new DataView(bytes.buffer);
        for (let i = 0; i < channel.length; i++)
          channel[i] = view.getInt16(i * 2, true) / 32768;
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(analyser);
        sources.add(source);
        const token = speechToken;
        const alreadySpeaking = speaking;
        speaking = true;
        setStatus("Speaking");
        source.onended = () => {
          sources.delete(source);
          if (
            sources.size === 0 &&
            ttsComplete &&
            expectedId === speechId &&
            token === speechToken &&
            !stopped
          ) {
            finishPlayback(expectedId);
          }
        };
        nextPlayback = Math.max(context.currentTime + 0.06, nextPlayback);
        segments.push({ start: nextPlayback, duration: buffer.duration });
        source.start(nextPlayback);
        nextPlayback += buffer.duration;
        if (!alreadySpeaking) revealPlayback();
      }
      function playGreeting() {
        if (!prepared || greetingStarted) return;
        greetingStarted = true;
        beginSpeech(prepared.greeting, `greeting:${++speechToken}`, "greeting");
        setPhase("GREETING");
        if (prepared.greeting_pcm) {
          ttsComplete = true;
          void play(prepared.greeting_pcm, speechId).catch(() => {
            setNotice(
              "The opening audio was unavailable. Replaying the introduction.",
            );
            speakDevelopment();
          });
        } else speakDevelopment();
      }
      function connect() {
        if (stopped) return;
        restored = false;
        setStatus("Connecting");
        const ws = new WebSocket(
          apiUrl.replace(/^http/, "ws") + `/interviews/${id}/voice`,
        );
        socket.current = ws;
        ws.onmessage = (e) => {
          if (stopped) return;
          const event = JSON.parse(e.data);
          if (event.type === "restored") {
            if (fullscreenPaused.current) {
              ws.send(JSON.stringify({ type: "fullscreen_pause" }));
              pausePlayback.current(true);
            }
            restored = true;
            // Audio is transient: a new connection starts a fresh sequence.
            pending.clear();
            sequence = 0;
            setNotice(
              previouslyConnected
                ? "Connection restored. Your confirmed answers are saved. Please repeat any unfinished answer."
                : "",
            );
            previouslyConnected = true;
            setConnected(true);
            setError("");
            setDevelopment(event.development);
            isDevelopment = event.development;
            if (event.has_introduced) {
              setQuestion(event.question);
              setFullQuestion(event.question || "");
              setPhase(event.phase || "LISTENING");
              savedQuestion = event.question || "";
              captionText = savedQuestion;
              speechId = event.speech_id || "";
              listening =
                !event.playback_pending && event.phase === "LISTENING";
              listenAfter = context.currentTime + 0.25;
            }
            setQuestionNumber(event.question_number ?? 0);
            setTopicElapsed(event.topic_elapsed || 0);
            setTopicAllotted(event.topic_allotted || 60);
            if (typeof event.section === "string") setSection(event.section);
            setStatus(
              event.has_introduced ? "Listening" : "Preparing introduction",
            );
            if (event.development) enableDevSpeech();
            if (!event.has_introduced) playGreeting();
          } else if (event.type === "ack") {
            for (const n of pending.keys())
              if (n <= event.sequence) pending.delete(n);
          } else if (event.type === "question") {
            setNotice("");
            isDevelopment = event.development;
            beginSpeech(event.text, event.speech_id, "question");
            savedQuestion = event.text;
            if (typeof event.question_number === "number")
              setQuestionNumber(event.question_number);
            setTopicElapsed(event.topic_elapsed || 0);
            setTopicAllotted(event.topic_allotted || 60);
            setPhase(event.phase || "ASKING");
            setSection(event.section);
            if (event.development) speakDevelopment();
          } else if (
            event.type === "audio_complete" &&
            event.speech_id === speechId &&
            !playbackAcknowledged
          ) {
            ttsComplete = true;
            if (sources.size === 0) {
              finishPlayback(event.speech_id);
            }
          } else if (
            event.type === "audio_fallback" &&
            event.speech_id === speechId
          ) {
            const kind = speechKind;
            beginSpeech(event.text, event.speech_id, kind);
            setNotice(
              "The interviewer’s voice is reconnecting. We’re using your browser’s voice to keep the conversation going.",
            );
            speakDevelopment();
          } else if (event.type === "audio") {
            void play(event.data, event.speech_id).catch(() =>
              setError("Audio playback failed."),
            );
          } else if (event.type === "answer_finished")
            setNotice(
              "Answer finished. Waiting for confirmed speech; if nothing was heard, please try again.",
            );
          else if (event.type === "thinking") {
            listening = false;
            setStatus("Thinking");
            setPhase("TRANSITION");
          } else if (event.type === "closing_pending") {
            listening = !speaking;
            setPhase("CLOSING");
            setStatus("Waiting for your final answer");
          } else if (event.type === "closing" || event.type === "reminder") {
            beginSpeech(event.text, event.speech_id, event.type);
            setPhase(event.type === "closing" ? "CLOSING" : "ASKING");
            if (event.development) speakDevelopment();
          } else if (event.type === "interrupted") {
            if (speechKind === "greeting" && !playbackAcknowledged) return;
            stopAudio();
            listening = false;
            setStatus("Processing your answer");
          } else if (event.type === "timer") {
            setRemaining(event.remaining);
            setTopicElapsed(event.topic_elapsed || 0);
            setTopicAllotted(event.topic_allotted || 60);
            if (event.phase === "CLOSING") setPhase("CLOSING");
          } else if (event.type === "error") setError(event.message);
          else if (event.type === "completed") {
            stopped = true;
            void leaveInterview();
          }
        };
        ws.onclose = (e) => {
          if (stopped) return;
          restored = false;
          pending.clear();
          setConnected(false);
          stopAudio();
          listening = false;
          greetingStarted = false;
          setEnding(false);
          if (e.code === 4429) {
            setStatus("Waiting for an interview slot");
            setNotice("All interview slots are busy. Retrying shortly.");
            reconnect = setTimeout(connect, 10000);
            return;
          }
          if (e.code === 4503) {
            setStatus("Waiting for the interview service");
            setNotice(
              "The interview service is temporarily unavailable. Retrying shortly.",
            );
            reconnect = setTimeout(connect, 15000);
            return;
          }
          if (e.code === 4409 && e.reason === "Interview already active") {
            setStatus("Waiting for session recovery");
            reconnect = setTimeout(connect, 1500);
            return;
          }
          if (e.code >= 4400) {
            setError(
              "Interview unavailable. Check your sign-in, preparation, consent and deadline.",
            );
            return;
          }
          setStatus("Reconnecting");
          setNotice(
            "Restoring your confirmed progress. Please repeat any unfinished answer after reconnecting.",
          );
          reconnect = setTimeout(connect, 1500);
        };
      }
      capture.port.onmessage = (e) => {
        const samples = new Int16Array(e.data);
        if (
          !restored ||
          fullscreenPaused.current ||
          socket.current?.readyState !== WebSocket.OPEN
        )
          return;
        if (pending.size > 128 || socket.current.bufferedAmount > 262144) {
          setError("Connection is too slow. Restoring confirmed progress.");
          socket.current.close();
          return;
        }
        // Suppress speaker echo through the end of playback and its short tail.
        if (
          micMuted.current ||
          !listening ||
          speaking ||
          context.currentTime < listenAfter
        )
          samples.fill(0);
        const packet = new ArrayBuffer(1028);
        new DataView(packet).setUint32(0, sequence, true);
        new Int16Array(packet, 4).set(samples);
        pending.set(sequence++, packet);
        socket.current.send(packet);
      };
      media.getTracks().forEach((track) => {
        track.onended = () => {
          micMuted.current = true;
          setCameraOn(false);
          stopAudio();
          if (socket.current?.readyState === WebSocket.OPEN)
            socket.current.send(JSON.stringify({ type: "device_pause" }));
          setError(
            "A device disconnected. Reconnect your camera and microphone to continue.",
          );
        };
      });
      cleanup.current = () => {
        if (disposed) return;
        disposed = true;
        stopped = true;
        setCameraOn(false);
        controller.abort();
        if (reconnect) clearTimeout(reconnect);
        capture.port.onmessage = null;
        pending.clear();
        stopAudio();
        cancelAnimationFrame(animation);
        recognition?.stop();
        socket.current?.close();
        capture.disconnect();
        media.getTracks().forEach((t) => {
          t.onended = null;
          t.stop();
        });
        if (context.state !== "closed") void context.close();
      };
      repeatQuestion.current = () => {
        if (speechKind === "greeting") return;
        listening = false;
        stopAudio();
        socket.current?.send(JSON.stringify({ type: "repeat_question" }));
        setStatus("Preparing question");
      };
      finishAnswer.current = () => {
        if (isDevelopment) {
          recognition?.stop();
          setNotice(
            "Answer finished. Waiting for the speech service to confirm your words.",
          );
        } else {
          socket.current?.send(JSON.stringify({ type: "finish_answer" }));
          setNotice("Finishing your answer…");
        }
      };
      connect();
    } catch (e) {
      if (controller.signal.aborted) return;
      setRunning(false);
      setStatus("Ready to connect");
      setError(
        e instanceof Error ? e.message : "Could not start your devices.",
      );
      cleanup.current();
    }
  }
  function begin() {
    if (!prepared || running) return;
    lobbyStream.current?.getTracks().forEach((track) => track.stop());
    lobbyStream.current = null;
    void start();
  }
  async function leaveInterview() {
    if (completed.current) return;
    completed.current = true;
    setPhase("ENDED");
    cleanup.current();
    lobbyStream.current?.getTracks().forEach((track) => track.stop());
    if (document.fullscreenElement)
      await document.exitFullscreen().catch(() => {});
    router.replace("/candidate/dashboard");
  }
  async function end() {
    if (submitting.current) return;
    submitting.current = true;
    setEndError("");
    setEnding(true);
    setStatus("Finishing your interview…");
    try {
      await api(`/interviews/${id}/end`, "candidate", {
        method: "POST",
        timeoutMs: 12000,
      });
      await leaveInterview();
    } catch (e) {
      submitting.current = false;
      setEnding(false);
      setStatus("Your answers are saved. Please try submitting again.");
      setEndError(
        e instanceof Error
          ? e.message
          : "We couldn’t submit your interview. Please try again.",
      );
    }
  }
  return (
    <>
      {fullscreenMissing && (
        <FullscreenOverlay
          onReturn={() => void restoreFullscreen()}
          error={fullscreenError}
        />
      )}
      <InterviewRoom
        role={interviewInfo}
        question={fullQuestion}
        revealed={question.trim().split(/\s+/).filter(Boolean).length}
        speaking={phase === "GREETING" || status === "Speaking"}
        questionNumber={questionNumber}
        canAnswer={phase === "LISTENING"}
        sections={sections}
        currentSection={section}
        elapsed={
          remaining === null ? 0 : Math.max(0, plannedSeconds - remaining)
        }
        remaining={remaining === null ? plannedSeconds : remaining}
        topicProgress={topicElapsed / Math.max(1, topicAllotted)}
        ready={!!prepared}
        connected={connected}
        running={running}
        cameraOn={cameraOn}
        videoRef={video}
        status={status}
        error={error}
        notice={
          notice ||
          (development
            ? "Practice mode · browser speech and sample questions"
            : "")
        }
        ending={ending}
        onStart={() => {
          if (running) {
            cleanup.current();
            setConnected(false);
            void start();
          } else begin();
        }}
        onRepeat={() => repeatQuestion.current()}
        onFinish={() => finishAnswer.current()}
        onEnd={() => {
          setEndError("");
          setConfirmEnd(true);
        }}
      />
      {confirmEnd && (
        <div className="modal-backdrop">
          <div
            className="panel"
            role="dialog"
            aria-modal="true"
            aria-label="End interview"
          >
            <h2>End this interview?</h2>
            <p className="subtitle">
              Your confirmed answers will be submitted for evaluation.
              {!connected &&
                " You can submit even while the voice connection is offline."}
            </p>
            {endError && (
              <p className="notice" role="alert">
                {endError}
              </p>
            )}
            <div className="actions">
              <Button
                className="button secondary"
                onClick={() => setConfirmEnd(false)}
                disabled={ending}
              >
                Continue interview
              </Button>
              <Button
                className="button primary"
                onClick={end}
                disabled={ending}
              >
                {ending ? "Submitting…" : "End interview"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
