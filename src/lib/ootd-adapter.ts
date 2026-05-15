import "server-only";

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { buildVirtualTryOn, parseBodyPhoto } from "@/lib/ai-engine";
import type { GarmentCardData, VirtualTryOnResult } from "@/lib/types";

const execFileAsync = promisify(execFile);
const LOCK_DIR = path.join(os.tmpdir(), "ai-closet-web-ootd-lock");

type OotdModelType = "hd" | "dc";
type OotdCategory = "upperbody" | "lowerbody" | "dress";

type OotdExecutionInput = {
  title: string;
  pose?: "front" | "casual" | "power";
  garments: GarmentCardData[];
  modelImageUrl?: string;
  garmentImageUrl?: string;
};

type OotdSelection = {
  modelType: OotdModelType;
  category: OotdCategory;
  categoryIndex: 0 | 1 | 2;
  garment: GarmentCardData;
};

function getRepoRoot() {
  return process.env.OOTD_REPO_ROOT || path.resolve(process.cwd(), "..", "OOTDiffusion-main");
}

function getPythonPath(repoRoot: string) {
  return path.join(repoRoot, ".venv", "Scripts", "python.exe");
}

function isRasterDataUrl(value?: string | null) {
  return Boolean(
    value &&
      /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(value)
  );
}

function inferSelection(garments: GarmentCardData[]): OotdSelection | null {
  const dress = garments.find((item) => item.category === "DRESS");
  if (dress) {
    return {
      modelType: "dc",
      category: "dress",
      categoryIndex: 2,
      garment: dress
    };
  }

  const bottom = garments.find((item) => item.category === "BOTTOM");
  const topLike = garments.find((item) =>
    item.category === "TOP" || item.category === "OUTERWEAR"
  );

  if (!topLike && bottom) {
    return {
      modelType: "dc",
      category: "lowerbody",
      categoryIndex: 1,
      garment: bottom
    };
  }

  if (topLike) {
    return {
      modelType: "hd",
      category: "upperbody",
      categoryIndex: 0,
      garment: topLike
    };
  }

  return null;
}

async function pathExists(target: string) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function withLock<T>(fn: () => Promise<T>) {
  for (;;) {
    try {
      await fs.mkdir(LOCK_DIR);
      break;
    } catch (error) {
      const value = error as NodeJS.ErrnoException;
      if (value.code !== "EEXIST") {
        throw error;
      }
      await sleep(200);
    }
  }

  try {
    return await fn();
  } finally {
    await fs.rm(LOCK_DIR, { recursive: true, force: true });
  }
}

function extensionForDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,/);
  const subtype = match?.[1]?.toLowerCase() ?? "png";

  if (subtype === "jpeg" || subtype === "jpg") {
    return "jpg";
  }

  if (subtype === "webp") {
    return "webp";
  }

  return "png";
}

async function writeDataUrlToFile(dataUrl: string, target: string) {
  const payload = dataUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
  await fs.writeFile(target, Buffer.from(payload, "base64"));
}

async function fileToDataUrl(target: string) {
  const extension = path.extname(target).toLowerCase();
  const mime =
    extension === ".jpg" || extension === ".jpeg"
      ? "image/jpeg"
      : extension === ".webp"
        ? "image/webp"
        : "image/png";
  const buffer = await fs.readFile(target);
  return `data:${mime};base64,${buffer.toString("base64")}`;
}

export async function buildTryOnWithOotd(
  input: OotdExecutionInput
): Promise<VirtualTryOnResult | null> {
  const selection = inferSelection(input.garments);
  if (!selection) {
    return null;
  }

  const repoRoot = getRepoRoot();
  const pythonPath = getPythonPath(repoRoot);
  const runDir = path.join(repoRoot, "run");
  const scriptPath = path.join(runDir, "run_ootd.py");
  const outputDir = path.join(runDir, "images_output");

  const runtimeReady = await Promise.all([
    pathExists(repoRoot),
    pathExists(pythonPath),
    pathExists(scriptPath),
    pathExists(path.join(repoRoot, "checkpoints", "ootd"))
  ]);

  if (runtimeReady.some((item) => !item)) {
    return null;
  }

  const modelSource = input.modelImageUrl;
  const garmentSource = input.garmentImageUrl ?? selection.garment.imageUrl;

  if (
    typeof modelSource !== "string" ||
    typeof garmentSource !== "string" ||
    !isRasterDataUrl(modelSource) ||
    !isRasterDataUrl(garmentSource)
  ) {
    return null;
  }

  const verifiedModelSource: string = modelSource;
  const verifiedGarmentSource: string = garmentSource;

  const jobId = randomUUID();
  const workingDir = path.join(os.tmpdir(), "ai-closet-web-ootd", jobId);
  await fs.mkdir(workingDir, { recursive: true });

  const modelPath = path.join(workingDir, `model.${extensionForDataUrl(verifiedModelSource)}`);
  const clothPath = path.join(workingDir, `cloth.${extensionForDataUrl(verifiedGarmentSource)}`);

  await writeDataUrlToFile(verifiedModelSource, modelPath);
  await writeDataUrlToFile(verifiedGarmentSource, clothPath);

  try {
    return await withLock(async () => {
      const outputPrefix = `out_${selection.modelType}_`;
      const existing = await fs.readdir(outputDir);
      await Promise.all(
        existing
          .filter((item) => item.startsWith(outputPrefix) || item === "mask.jpg")
          .map((item) => fs.rm(path.join(outputDir, item), { force: true }))
      );

      await execFileAsync(
        pythonPath,
        [
          "run_ootd.py",
          "--model_path",
          modelPath,
          "--cloth_path",
          clothPath,
          "--model_type",
          selection.modelType,
          "--category",
          String(selection.categoryIndex),
          "--sample",
          "1",
          "--step",
          "12",
          "--scale",
          "1.8",
          "--width",
          "384",
          "--height",
          "512"
        ],
        {
          cwd: runDir,
          timeout: 20 * 60 * 1000,
          maxBuffer: 20 * 1024 * 1024,
          env: {
            ...process.env,
            PYTHONNOUSERSITE: "1",
            USE_TF: "0",
            TRANSFORMERS_NO_TF: "1",
            USE_FLAX: "0"
          }
        }
      );

      const created = (await fs.readdir(outputDir))
        .filter((item) => item.startsWith(outputPrefix))
        .sort();

      const outputFile = created[0];
      if (!outputFile) {
        return null;
      }

      const previewUrl = await fileToDataUrl(path.join(outputDir, outputFile));
      const maskPath = path.join(outputDir, "mask.jpg");
      const maskUrl = (await pathExists(maskPath)) ? await fileToDataUrl(maskPath) : null;
      const bodyParsing = parseBodyPhoto({
        pose: input.pose,
        topColorHex: selection.garment.category === "BOTTOM" ? undefined : selection.garment.colorHex,
        bottomColorHex: selection.garment.category === "BOTTOM" ? selection.garment.colorHex : undefined
      });

      return {
        previewUrl,
        bodyParsing: {
          ...bodyParsing,
          silhouetteUrl: maskUrl ?? bodyParsing.silhouetteUrl,
          notes: [
            ...bodyParsing.notes,
            `OOTDiffusion ${selection.modelType.toUpperCase()} executed with ${selection.category}.`
          ]
        },
        stylingNotes: [
          `Primary garment: ${selection.garment.name}`,
          `Engine: OOTDiffusion ${selection.modelType.toUpperCase()}`
        ],
        blendSteps: [
          "OpenPose keypoint extraction",
          "Human parsing mask generation",
          "OOTDiffusion latent fusion",
          "PNG output export"
        ],
        score: 94,
        engine: "ootd",
        mode: "real",
        warnings: [],
        debug: {
          modelType: selection.modelType,
          category: selection.category,
          primaryGarmentName: selection.garment.name,
          usedModelPhoto: true
        }
      };
    });
  } finally {
    await fs.rm(workingDir, { recursive: true, force: true });
  }
}

export function buildTryOnFallback(input: OotdExecutionInput, warnings: string[] = []) {
  const result = buildVirtualTryOn({
    pose: input.pose,
    title: input.title,
    garments: input.garments
  });

  return {
    ...result,
    engine: "mock" as const,
    mode: "preview" as const,
    warnings,
    debug: {
      modelType: undefined,
      category: undefined,
      primaryGarmentName: input.garments[0]?.name,
      usedModelPhoto: Boolean(input.modelImageUrl)
    }
  };
}
