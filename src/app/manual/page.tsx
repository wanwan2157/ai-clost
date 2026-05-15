import { Shirt, Sparkles, MessageSquare, Camera, Heart, Scissors, Trash2, Settings } from "lucide-react";

import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";

type ManualStep = {
  icon: typeof Shirt;
  step: string;
  title: string;
  body: string;
  tips?: string[];
};

const steps: ManualStep[] = [
  {
    icon: Shirt,
    step: "01",
    title: "Build your wardrobe",
    body: "Go to Wardrobe and upload individual garment photos. The AI Autofill reads the image and fills in category, color, pattern, season, and material automatically.",
    tips: [
      "One garment per photo gives the best autofill results.",
      "Tap the trash icon on any card to remove a piece you no longer own.",
      "Hover over a card to reveal quick actions."
    ]
  },
  {
    icon: Scissors,
    step: "02",
    title: "Split full-body photos in AI Studio",
    body: "Have a tall photo with top and bottom? Open AI Studio — Garment Intake, upload the image, and press AI Smart Split. The model detects each garment and saves them as two wardrobe items.",
    tips: [
      "Works best when top and bottom are clearly visible.",
      "You can refine detected metadata before saving."
    ]
  },
  {
    icon: Sparkles,
    step: "03",
    title: "Try on garments virtually",
    body: "In AI Studio — Qwen Virtual Try-On, upload your full-body photo and select up to three garments. The AI generates a new image of you wearing those pieces.",
    tips: [
      "Use a well-lit, front-facing full-body photo.",
      "Generation typically takes about 30 seconds — a loading popup will keep you informed."
    ]
  },
  {
    icon: Heart,
    step: "04",
    title: "Review and rate looks",
    body: "Looks shows daily outfit recommendations. Mark what you actually wore, save favorites, and like or dislike suggestions. These signals improve future recommendations.",
    tips: [
      "Wearing a piece updates its last-worn date and reduces dormant weight.",
      "Dislikes de-prioritize similar combinations next time."
    ]
  },
  {
    icon: MessageSquare,
    step: "05",
    title: "Ask the Chat Assistant",
    body: "Chat Assistant is text-first. Ask things like: 'What can I wear for a date tonight?' It returns outfit suggestions grounded in your own wardrobe.",
    tips: [
      "Be specific about occasion, weather, and mood for sharper picks.",
      "Follow-up prompts help narrow the answer further."
    ]
  },
  {
    icon: Camera,
    step: "06",
    title: "Use the Video Assistant",
    body: "Video Assistant adds live voice and camera frames. Point the camera at a garment to capture a focused crop, or ask questions out loud while facing the camera.",
    tips: [
      "Capture piece' snaps a wardrobe-ready crop from the live video.",
      "Voice input and voice output can be toggled independently."
    ]
  },
  {
    icon: Settings,
    step: "07",
    title: "Tune your profile",
    body: "Open Profile to set your city (for weather-aware recommendations) and style keywords. These signals shape daily styling and assistant responses.",
    tips: [
      "City is used to pull live weather and plan appropriate layers.",
      "Style keywords bias outfit selection toward your preferred aesthetic."
    ]
  },
  {
    icon: Trash2,
    step: "08",
    title: "Clean up mistakes",
    body: "Made a duplicate or uploaded a wrong photo? Hover any wardrobe card and click the trash icon to remove it. Associated outfit references are cleaned up automatically.",
    tips: [
      "Deletion also removes the item from saved outfits that referenced it.",
      "Confirmation prompt prevents accidental removal."
    ]
  }
];

export default function ManualPage() {
  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Manual"
        title="How to use StyleMate"
        subtitle="A complete operating guide for your AI-powered wardrobe, from intake to virtual try-on."
      />

      <div className="grid gap-4 xl:grid-cols-2">
        {steps.map(({ icon: Icon, step, title, body, tips }) => (
          <Card key={step} className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <Icon className="h-5 w-5" />
              </div>
              <div className="flex-1 space-y-1">
                <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Step {step}</p>
                <p className="font-serif-display text-[24px] leading-tight">{title}</p>
              </div>
            </div>
            <p className="text-sm leading-7 text-[var(--muted)]">{body}</p>
            {tips?.length ? (
              <ul className="space-y-2 rounded-2xl bg-[var(--surface)] p-4">
                {tips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2 text-xs leading-6 text-[var(--foreground)]">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>
        ))}
      </div>

      <Card className="space-y-3">
        <p className="font-serif-display text-[24px] leading-none">Keyboard & performance tips</p>
        <ul className="grid gap-2 text-sm leading-6 text-[var(--muted)] sm:grid-cols-2">
          <li className="flex items-start gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />Use high-resolution photos (at least 800px) for best AI accuracy.</li>
          <li className="flex items-start gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />Generated try-on images expire in ~24 hours — download to keep them.</li>
          <li className="flex items-start gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />The assistant uses only garments already in your wardrobe.</li>
          <li className="flex items-start gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />Refreshing the page preserves your wardrobe but resets unsaved form inputs.</li>
        </ul>
      </Card>
    </div>
  );
}
