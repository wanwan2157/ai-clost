import { promises as fs } from "fs";
import path from "path";

import { NextResponse } from "next/server";
import { z } from "zod";

const tryonSchema = z.object({
  personImageUrl: z.string().min(1),
  garmentImageUrls: z.array(z.string().min(1)).min(1).max(3),
  garmentDescriptions: z.array(z.string()).optional(),
  prompt: z.string().optional()
});

async function toDataUrl(input: string): Promise<string> {
  if (input.startsWith("data:")) {
    return input;
  }
  // local public path
  if (input.startsWith("/")) {
    const filePath = path.join(process.cwd(), "public", input.replace(/^\//, ""));
    const buf = await fs.readFile(filePath);
    const ext = path.extname(filePath).slice(1).toLowerCase() || "jpeg";
    const mime = ext === "jpg" ? "jpeg" : ext;
    return `data:image/${mime};base64,${buf.toString("base64")}`;
  }
  // remote URL — fetch and convert
  const resp = await fetch(input);
  if (!resp.ok) throw new Error(`Failed to fetch ${input}`);
  const buf = Buffer.from(await resp.arrayBuffer());
  const contentType = resp.headers.get("content-type") || "image/jpeg";
  return `data:${contentType};base64,${buf.toString("base64")}`;
}

export async function POST(request: Request) {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "DASHSCOPE_API_KEY is not configured." },
      { status: 500 }
    );
  }

  const body = await request.json();
  const parsed = tryonSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const personDataUrl = await toDataUrl(parsed.data.personImageUrl);
    const garmentDataUrls = await Promise.all(
      parsed.data.garmentImageUrls.map(toDataUrl)
    );

    const garmentList = (parsed.data.garmentDescriptions ?? []).filter(Boolean);
    const descriptionLine = garmentList.length
      ? `The garments are: ${garmentList.join("; ")}.`
      : "";

    const prompt = parsed.data.prompt
      || [
        "Image 1 shows a person.",
        garmentDataUrls.length === 1
          ? "Image 2 shows a garment."
          : `Images 2 to ${garmentDataUrls.length + 1} show garments.`,
        descriptionLine,
        "Generate a new photo where the person is wearing the garment(s) shown.",
        "Keep the person's face, hair, body proportions, pose and the original background unchanged.",
        "Make the lighting, fabric drape and shadows look natural and photorealistic.",
        "Do not add any text, logos or watermarks."
      ].filter(Boolean).join(" ");

    const content: Array<{ image?: string; text?: string }> = [
      { image: personDataUrl },
      ...garmentDataUrls.map((url) => ({ image: url })),
      { text: prompt }
    ];

    const dashResp = await fetch(
      "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: process.env.QWEN_IMAGE_EDIT_MODEL || "qwen-image-edit",
          input: { messages: [{ role: "user", content }] },
          parameters: {
            negative_prompt: "low quality, blurry, distorted face, extra limbs, text, watermark"
          }
        }),
        signal: AbortSignal.timeout(180000)
      }
    );

    if (!dashResp.ok) {
      const errorText = await dashResp.text().catch(() => "");
      console.error(`Qwen image edit error ${dashResp.status}: ${errorText}`);
      return NextResponse.json(
        { error: `Qwen API ${dashResp.status}`, detail: errorText },
        { status: 502 }
      );
    }

    const payload = await dashResp.json() as {
      output?: {
        choices?: Array<{
          message?: {
            content?: Array<{ image?: string; text?: string }>;
          };
        }>;
      };
      usage?: unknown;
      request_id?: string;
    };

    const items = payload?.output?.choices?.[0]?.message?.content ?? [];
    const generatedImage = items.find((i) => i.image)?.image;

    if (!generatedImage) {
      console.error("Qwen returned no image:", JSON.stringify(payload).slice(0, 500));
      return NextResponse.json(
        { error: "AI returned no image" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      imageUrl: generatedImage,
      requestId: payload?.request_id,
      usage: payload?.usage,
      prompt
    });
  } catch (error) {
    console.error("Qwen try-on failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
