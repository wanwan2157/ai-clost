"use client";

import Image from "next/image";
import {
  CalendarCheck2,
  Camera,
  CameraOff,
  LoaderCircle,
  Mic,
  MicOff,
  Search,
  Share2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX
} from "lucide-react";
import { startTransition, useEffect, useMemo, useRef, useState } from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { GarmentTile } from "@/components/wardrobe/garment-tile";
import { useInteractions } from "@/hooks/use-interactions";
import {
  buildGarmentPreviewSet,
  buildOutfitShareCard,
  estimateDominantColor
} from "@/lib/client-image";
import { garmentDisplayName, getOccasionLabel } from "@/lib/content";
import type {
  AssistantResponse,
  GarmentProcessingResult,
  OutfitRecommendation
} from "@/lib/types";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

type AssistantMode = "chat" | "video";
type FrameFocus = "upper" | "lower" | "full";

const promptExamples = [
  "Does this blue shirt work for an interview?",
  "Build me a weekend date look from my wardrobe.",
  "I just bought this outer layer. How should I style it?"
];

function DynamicGarmentStrip({ outfit }: { outfit: OutfitRecommendation }) {
  return (
    <div
      className="grid gap-3"
      style={{
        gridTemplateColumns: `repeat(${Math.min(Math.max(outfit.garments.length, 1), 5)}, minmax(0, 1fr))`
      }}
    >
      {outfit.garments.slice(0, 5).map((garment) => (
        <div key={garment.id} className="space-y-2">
          <div className="relative overflow-hidden rounded-[18px] bg-[var(--surface)]">
            <Image
              src={garment.imageUrl ?? ""}
              alt={garment.name}
              fill
              unoptimized
              sizes="25vw"
              className="object-cover"
            />
            <div className="aspect-square w-full" />
          </div>
          <p className="text-xs text-[var(--muted)]">{garmentDisplayName(garment)}</p>
        </div>
      ))}
    </div>
  );
}

export function VideoStylist({ mode = "chat" }: { mode?: AssistantMode }) {
  const { dictionary, locale } = usePreferences();
  const { isDisliked, isLiked, isSaved, isWornToday, record } = useInteractions();
  const [query, setQuery] = useState(promptExamples[0]!);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<AssistantResponse | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [cameraReady, setCameraReady] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [capturePending, setCapturePending] = useState(false);
  const [captureSaved, setCaptureSaved] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [captureResult, setCaptureResult] = useState<GarmentProcessingResult | null>(null);
  const [frameFocus, setFrameFocus] = useState<FrameFocus>("upper");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const recognitionLanguage = "en-US";
  const title = mode === "chat" ? "Chat Assistant" : "Video Assistant";
  const subtitle =
    mode === "chat"
      ? "Use text and quick prompts to search your wardrobe and rerank looks."
      : "Use camera and voice for live guidance, then capture wardrobe pieces from the frame.";

  const statusText = useMemo(
    () =>
      cameraReady
        ? "Video is live. Keep the frame centered on the clothing area."
        : "Open the camera when you want voice and live-frame support.",
    [cameraReady]
  );

  useEffect(() => {
    setVoiceSupported(
      typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
    );
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
    };
  }, []);

  function speak(text: string) {
    if (!speechEnabled || typeof window === "undefined" || !window.speechSynthesis) {
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = recognitionLanguage;

    const matchedVoice = window.speechSynthesis
      .getVoices()
      .find((voice) => voice.lang.toLowerCase().startsWith(recognitionLanguage.toLowerCase().slice(0, 2)));

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    window.speechSynthesis.speak(utterance);
  }

  function appendThread(userText: string, assistantText: string) {
    startTransition(() => {
      setMessages((current) => [
        ...current,
        { id: `${Date.now()}-u`, role: "user", content: userText },
        { id: `${Date.now()}-a`, role: "assistant", content: assistantText }
      ]);
    });
  }

  function captureCurrentFrame(focus: FrameFocus = "full") {
    const video = videoRef.current;

    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      throw new Error("The live video feed is not ready yet.");
    }

    const cropMap: Record<FrameFocus, { x: number; y: number; width: number; height: number }> = {
      upper: { x: 0.18, y: 0.22, width: 0.64, height: 0.38 },
      lower: { x: 0.2, y: 0.52, width: 0.6, height: 0.28 },
      full: { x: 0.1, y: 0.14, width: 0.8, height: 0.74 }
    };
    const area = cropMap[focus];
    const sx = Math.round(video.videoWidth * area.x);
    const sy = Math.round(video.videoHeight * area.y);
    const sw = Math.round(video.videoWidth * area.width);
    const sh = Math.round(video.videoHeight * area.height);
    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("The browser cannot read the current frame.");
    }

    context.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);
    return canvas.toDataURL("image/jpeg", 0.92);
  }

  async function openCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false
    });

    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    }
    setCameraReady(true);
  }

  function closeCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }

  function toggleListening() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!Recognition) {
      setSpeechError("Speech recognition is not supported in this browser. Chrome works best.");
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new Recognition();
    recognition.lang = recognitionLanguage;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = Array.from({ length: event.results.length }, (_, index) => {
        return event.results[index]?.[0]?.transcript ?? "";
      }).join("");

      setQuery(transcript);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognition.onerror = (event) => {
      setListening(false);
      setSpeechError(event.message || event.error);
    };
    recognitionRef.current = recognition;
    setSpeechError(null);
    setListening(true);
    recognition.start();
  }

  async function captureGarmentFromVideo() {
    setCapturePending(true);
    setCaptureSaved(false);
    setCaptureError(null);

    try {
      const imageUrl = captureCurrentFrame(frameFocus);
      const response = await fetch("/api/ai/garment-process", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          imageUrl,
          hint: `${query} focus ${frameFocus}`
        })
      });

      const payload = (await response.json()) as GarmentProcessingResult | { error?: string };

      if (!response.ok) {
        throw new Error("error" in payload ? payload.error || "Failed to capture the garment." : "Failed to capture the garment.");
      }

      const parsed = payload as GarmentProcessingResult;
      const correctedColor = await estimateDominantColor(imageUrl, parsed.extraction.crop);
      const previewSet = await buildGarmentPreviewSet(imageUrl, parsed.extraction.crop);
      setCaptureResult({
        ...parsed,
        ...previewSet,
        metadata: {
          ...parsed.metadata,
          color: correctedColor.value,
          colorHex: correctedColor.hex
        }
      });
    } catch (error) {
      setCaptureResult(null);
      setCaptureError(error instanceof Error ? error.message : "Failed to capture the current frame.");
    } finally {
      setCapturePending(false);
    }
  }

  async function submit(nextQuery?: string) {
    const effectiveQuery = (nextQuery ?? query).trim();
    if (!effectiveQuery) {
      return;
    }

    setPending(true);
    let frameImageUrl: string | undefined;

    if (mode === "video" && cameraReady) {
      try {
        frameImageUrl = captureCurrentFrame(frameFocus === "lower" ? "full" : frameFocus);
      } catch (error) {
        setCaptureError(error instanceof Error ? error.message : "Failed to capture the current frame.");
      }
    }

    try {
      const response = await fetch("/api/assistant/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          query: effectiveQuery,
          frameImageUrl
        })
      });
      const payload = (await response.json()) as AssistantResponse;
      setResult(payload);
      appendThread(effectiveQuery, payload.answer);
      speak(payload.answer);
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } finally {
      setPending(false);
    }
  }

  async function saveCapturedGarment() {
    if (!captureResult) {
      return;
    }

    await fetch("/api/garments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        garments: [
          {
            name: captureResult.metadata.name,
            category: captureResult.metadata.category,
            color: captureResult.metadata.color,
            colorHex: captureResult.metadata.colorHex,
            pattern: captureResult.metadata.pattern,
            season: captureResult.metadata.season,
            warmth: captureResult.metadata.warmth,
            material: captureResult.metadata.material,
            imageUrl: captureResult.flatLayUrl,
            notes: "Captured from the live video assistant.",
            tags: ["video capture", ...captureResult.metadata.tags]
          }
        ]
      })
    });

    setCaptureSaved(true);
  }

  async function saveOutfit(outfitId: string) {
    await record({ type: "SAVE", outfitId, toggle: true });
  }

  async function wearOutfit(outfit: OutfitRecommendation) {
    await record({
      type: "WORE",
      outfitId: outfit.id,
      garmentIds: outfit.garments.map((item) => item.id)
    });
  }

  async function reactToOutfit(outfitId: string, type: "LIKE" | "DISLIKE") {
    await record({ type, outfitId, toggle: true });
  }

  async function shareOutfit(outfit: OutfitRecommendation) {
    const dataUrl = await buildOutfitShareCard(outfit);
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const file = new File([blob], `${outfit.title.replace(/\s+/g, "-").toLowerCase()}.png`, {
      type: "image/png"
    });

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        title: outfit.title,
        files: [file]
      });
    } else {
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `${outfit.title.replace(/\s+/g, "-").toLowerCase()}.png`;
      anchor.click();
      URL.revokeObjectURL(downloadUrl);
    }

    await record({ type: "SHARE", outfitId: outfit.id });
  }

  function clearThread() {
    setMessages([]);
    setResult(null);
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Assistant"
        title={title}
        subtitle={subtitle}
      />

      {mode === "video" ? (
        <div className="grid gap-4 lg:grid-cols-[0.92fr_1.08fr]">
          <Card className="space-y-4">
            <div className="overflow-hidden rounded-[28px] bg-[linear-gradient(180deg,#e9e0d5_0%,#d4d8d1_100%)]">
              {!cameraReady ? (
                <div className="flex aspect-[4/5] items-center justify-center px-6 text-center text-sm text-[var(--muted)]">
                  Turn on the camera to preview the live feed. Keep the frame on clothing, not the face.
                </div>
              ) : null}
              <video
                ref={videoRef}
                className={cameraReady ? "aspect-[4/5] w-full object-cover" : "hidden"}
                muted
                playsInline
              />
            </div>

            <div className="flex flex-wrap gap-3">
              {!cameraReady ? (
                <Button translate="no" onClick={openCamera}>
                  <Camera className="mr-2 h-4 w-4" />
                  {dictionary.common.openCamera}
                </Button>
              ) : (
                <Button translate="no" variant="secondary" onClick={closeCamera}>
                  <CameraOff className="mr-2 h-4 w-4" />
                  Close camera
                </Button>
              )}

              <Button
                translate="no"
                variant={listening ? "primary" : "secondary"}
                onClick={toggleListening}
                disabled={!voiceSupported}
              >
                {listening ? <MicOff className="mr-2 h-4 w-4" /> : <Mic className="mr-2 h-4 w-4" />}
                {listening ? "Stop listening" : "Start speaking"}
              </Button>

              <Button
                translate="no"
                variant="ghost"
                onClick={() => {
                  if (speechEnabled) {
                    window.speechSynthesis?.cancel();
                  }
                  setSpeechEnabled((current) => !current);
                }}
              >
                {speechEnabled ? <Volume2 className="mr-2 h-4 w-4" /> : <VolumeX className="mr-2 h-4 w-4" />}
                {speechEnabled ? "Voice on" : "Voice off"}
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge>{cameraReady ? "Video ready" : "Awaiting camera"}</Badge>
              <Badge>{statusText}</Badge>
            </div>

            {speechError ? <p className="text-sm text-[var(--warm)]">{speechError}</p> : null}

            <div className="rounded-[24px] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
                    Live garment capture
                  </p>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                    Show a single garment to the camera and the system will prepare a focused wardrobe-ready crop.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button translate="no" variant="secondary" onClick={captureGarmentFromVideo} disabled={!cameraReady || capturePending}>
                    {capturePending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                    Capture piece
                  </Button>
                  {captureResult ? (
                    <Button translate="no" variant="ghost" onClick={saveCapturedGarment}>
                      <Sparkles className="mr-2 h-4 w-4" />
                      {captureSaved ? "Saved" : "Save to wardrobe"}
                    </Button>
                  ) : null}
                </div>
              </div>

              {captureError ? <p className="mt-3 text-sm leading-6 text-[var(--warm)]">{captureError}</p> : null}

              {captureResult ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {[captureResult.originalUrl, captureResult.flatLayUrl].map((src, index) => (
                    <div key={`${src}-${index}`} className="space-y-2">
                      <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
                        {index === 0 ? "Original frame" : "Focused save image"}
                      </p>
                      <div className="relative overflow-hidden rounded-[20px] bg-[var(--surface)]">
                        <Image src={src} alt="Captured garment" fill unoptimized sizes="30vw" className="object-cover" />
                        <div className="aspect-[4/5] w-full" />
                      </div>
                    </div>
                  ))}
                  <div className="sm:col-span-2 flex flex-wrap gap-2">
                    <Badge>{captureResult.metadata.name}</Badge>
                    <Badge>
                      {captureResult.provider === "qwen"
                        ? "Qwen Vision"
                        : captureResult.provider === "openai"
                          ? "OpenAI Vision"
                          : "Heuristic"}
                    </Badge>
                    <Badge>{captureResult.metadata.material ?? "Material TBD"}</Badge>
                    <Badge>{captureResult.metadata.color}</Badge>
                  </div>
                </div>
              ) : null}
            </div>
          </Card>

          <div ref={resultsRef} className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
                Voice query
              </p>
              <Badge>{messages.length / 2} turns</Badge>
            </div>

            <textarea
              className="min-h-28 rounded-[26px] border border-[var(--line)] bg-[var(--surface)] px-4 py-4 text-sm leading-6 outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />

            <div className="flex flex-wrap gap-2">
              {(["upper", "lower", "full"] as FrameFocus[]).map((focus) => (
                <button
                  key={focus}
                  type="button"
                  className={`rounded-full border px-4 py-2 text-sm transition ${
                    frameFocus === focus
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--button-foreground)]"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--foreground)]"
                  }`}
                  onClick={() => setFrameFocus(focus)}
                >
                  {focus === "upper" ? "Upper piece" : focus === "lower" ? "Lower piece" : "Full look"}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <Button translate="no" onClick={() => submit()} disabled={pending || !query.trim()}>
                {pending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                Ask video assistant
              </Button>
              <Button variant="ghost" onClick={clearThread}>
                Clear thread
              </Button>
            </div>

            {result ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{getOccasionLabel(locale, result.inferredOccasion)}</Badge>
                  {result.frameAnalysis ? <Badge>{result.frameAnalysis.provider ?? "heuristic"}</Badge> : null}
                  {result.aiSource && result.aiSource !== "rule" ? (
                    <Badge>{result.aiSource === "qwen" ? "Qwen AI" : "OpenAI"}</Badge>
                  ) : null}
                </div>
                <p className="text-sm leading-7 text-[var(--foreground)]">{result.answer}</p>
                {result.suggestions.map((outfit) => (
                  <div key={outfit.id} className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium">{outfit.title}</h3>
                      {outfit.aiSource && outfit.aiSource !== "rule" ? (
                        <Badge>{outfit.aiSource === "qwen" ? "Qwen AI" : "OpenAI"}</Badge>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{outfit.summary}</p>
                    <div className="mt-3">
                      <DynamicGarmentStrip outfit={outfit} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-3">
                      <Button translate="no" variant={isWornToday(outfit.id) ? "primary" : "secondary"} onClick={() => wearOutfit(outfit)}>
                        <CalendarCheck2 className="mr-2 h-4 w-4" />
                        {isWornToday(outfit.id) ? "Worn today" : "Wear today"}
                      </Button>
                      <Button translate="no" variant={isSaved(outfit.id) ? "primary" : "secondary"} onClick={() => saveOutfit(outfit.id)}>
                        <Sparkles className="mr-2 h-4 w-4" />
                        {isSaved(outfit.id) ? "Saved" : "Save look"}
                      </Button>
                      <Button variant="ghost" onClick={() => shareOutfit(outfit)}>
                        <Share2 className="mr-2 h-4 w-4" />
                        Share card
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </Card>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
                Chat input
              </p>
              <Badge>{messages.length / 2} turns</Badge>
            </div>

            <div className="max-h-[340px] space-y-3 overflow-y-auto rounded-[24px] bg-[var(--surface)] p-4">
              {messages.length === 0 ? (
                <p className="text-sm leading-7 text-[var(--muted)]">
                  Start with a wardrobe question, a scenario, or a styling check.
                </p>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={message.role === "assistant" ? "rounded-[22px] bg-[var(--accent-soft)] p-4" : "rounded-[22px] bg-[var(--surface-strong)] p-4"}
                  >
                    <p className="mb-2 text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
                      {message.role === "assistant" ? "Stylist" : "You"}
                    </p>
                    <p className="text-sm leading-7">{message.content}</p>
                  </div>
                ))
              )}
            </div>

            <textarea
              className="min-h-32 rounded-[26px] border border-[var(--line)] bg-[var(--surface)] px-4 py-4 text-sm leading-6 outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />

            <div className="flex flex-wrap gap-2">
              {promptExamples.map((example) => (
                <button
                  key={example}
                  type="button"
                  className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--muted)]"
                  onClick={() => setQuery(example)}
                >
                  {example}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <Button translate="no" onClick={() => submit()} disabled={pending || !query.trim()}>
                {pending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                Ask assistant
              </Button>
              <Button variant="ghost" onClick={clearThread}>
                Clear thread
              </Button>
            </div>
          </Card>

          <div ref={resultsRef} className="space-y-4">
            {result ? (
              <>
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{getOccasionLabel(locale, result.inferredOccasion)}</Badge>
                    {result.frameAnalysis ? <Badge>{result.frameAnalysis.provider ?? "heuristic"}</Badge> : null}
                    {result.aiSource && result.aiSource !== "rule" ? (
                      <Badge>{result.aiSource === "qwen" ? "Qwen AI" : "OpenAI"}</Badge>
                    ) : null}
                  </div>
                  <p className="text-sm leading-7 text-[var(--foreground)]">{result.answer}</p>
                  {result.followUpPrompts.length ? (
                    <div className="flex flex-wrap gap-2">
                      {result.followUpPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--muted)]"
                          onClick={() => {
                            setQuery(prompt);
                            void submit(prompt);
                          }}
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </Card>

                {result.matchedGarments.length > 0 ? (
                  <Card className="space-y-3">
                    <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
                      Matched garments
                    </p>
                    <div className="columns-2 gap-4">
                      {result.matchedGarments.map((garment) => (
                        <GarmentTile key={garment.id} garment={garment} locale={locale} compact />
                      ))}
                    </div>
                  </Card>
                ) : null}

                {result.suggestions.map((outfit) => (
                  <Card key={outfit.id} className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif-display text-[30px] leading-none">{outfit.title}</h3>
                      {outfit.aiSource && outfit.aiSource !== "rule" ? (
                        <Badge>{outfit.aiSource === "qwen" ? "Qwen AI" : "OpenAI"}</Badge>
                      ) : null}
                    </div>
                    <p className="text-sm leading-6 text-[var(--muted)]">{outfit.summary}</p>
                    <DynamicGarmentStrip outfit={outfit} />
                    <div className="space-y-2">
                      {outfit.reasons.map((reason) => (
                        <p key={reason} className="text-sm leading-6 text-[var(--muted)]">
                          {reason}
                        </p>
                      ))}
                    </div>
                    <p className="rounded-[20px] bg-[var(--accent-soft)] p-4 text-sm leading-6">{outfit.stylistNote}</p>
                    <div className="flex flex-wrap gap-3">
                      <Button translate="no" variant={isWornToday(outfit.id) ? "primary" : "secondary"} onClick={() => wearOutfit(outfit)}>
                        <CalendarCheck2 className="mr-2 h-4 w-4" />
                        {isWornToday(outfit.id) ? "Worn today" : "Wear today"}
                      </Button>
                      <Button translate="no" variant={isSaved(outfit.id) ? "primary" : "secondary"} onClick={() => saveOutfit(outfit.id)}>
                        <Sparkles className="mr-2 h-4 w-4" />
                        {isSaved(outfit.id) ? "Saved" : "Save look"}
                      </Button>
                      <Button translate="no" variant={isLiked(outfit.id) ? "primary" : "ghost"} onClick={() => reactToOutfit(outfit.id, "LIKE")}>
                        <ThumbsUp className="mr-2 h-4 w-4" />
                        {isLiked(outfit.id) ? "Liked" : "Like"}
                      </Button>
                      <Button translate="no" variant={isDisliked(outfit.id) ? "primary" : "ghost"} onClick={() => reactToOutfit(outfit.id, "DISLIKE")}>
                        <ThumbsDown className="mr-2 h-4 w-4" />
                        {isDisliked(outfit.id) ? "Disliked" : "Dislike"}
                      </Button>
                      <Button variant="ghost" onClick={() => shareOutfit(outfit)}>
                        <Share2 className="mr-2 h-4 w-4" />
                        Share card
                      </Button>
                    </div>
                  </Card>
                ))}
              </>
            ) : (
              <Card className="space-y-3">
                <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
                  Ready
                </p>
                <p className="text-sm leading-6 text-[var(--muted)]">
                  Ask for a look, a garment check, or a wardrobe-based alternative.
                </p>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
