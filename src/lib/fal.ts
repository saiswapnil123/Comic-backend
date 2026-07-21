import { fal } from "@fal-ai/client";
import { config, assertFalConfigured, HttpError } from "../config";
import { GeneratedImage, ImageSizePreset } from "../types";

let configured = false;

function ensureConfigured(): void {
  assertFalConfigured();
  if (!configured) {
    fal.config({ credentials: config.falKey });
    configured = true;
  }
}

/** Upload a raw image buffer to fal storage and return its public URL. */
export async function uploadImage(
  buffer: Buffer,
  mimeType: string,
  fileName: string,
): Promise<string> {
  ensureConfigured();
  const blob = new Blob([buffer], { type: mimeType });
  // fal's storage API accepts File/Blob; give it a name for nicer URLs.
  const file = new File([blob], fileName, { type: mimeType });
  return fal.storage.upload(file);
}

export interface GenerateParams {
  model: string;
  prompt: string;
  negativePrompt: string;
  referenceImageUrl: string;
  seed: number;
  imageSize: ImageSizePreset;
  /** 0..3, how strongly to lock onto the reference identity (flux-pulid). */
  idWeight?: number;
  numInferenceSteps?: number;
  guidanceScale?: number;
}

interface FalImage {
  url: string;
  width?: number;
  height?: number;
  content_type?: string | null;
}

interface FalImageResult {
  images?: FalImage[];
  image?: FalImage;
  seed?: number;
}

function pixelsFor(size: ImageSizePreset): { width: number; height: number } {
  switch (size) {
    case "square_hd":
      return { width: 1024, height: 1024 };
    case "square":
      return { width: 512, height: 512 };
    case "portrait_4_3":
      return { width: 768, height: 1024 };
    case "portrait_16_9":
      return { width: 576, height: 1024 };
    case "landscape_16_9":
      return { width: 1024, height: 576 };
    case "landscape_4_3":
    default:
      return { width: 1024, height: 768 };
  }
}

/**
 * Build the model-specific input payload. The identity-preservation models on
 * fal expose different field names, so we normalise here.
 */
function buildInput(params: GenerateParams): Record<string, unknown> {
  if (params.model === "fal-ai/ip-adapter-face-id") {
    const { width, height } = pixelsFor(params.imageSize);
    return {
      prompt: params.prompt,
      negative_prompt: params.negativePrompt,
      face_image_url: params.referenceImageUrl,
      seed: params.seed,
      width,
      height,
      num_inference_steps: params.numInferenceSteps ?? 50,
      guidance_scale: params.guidanceScale ?? 7.5,
      num_samples: 1,
    };
  }

  // Default: fal-ai/flux-pulid
  return {
    prompt: params.prompt,
    negative_prompt: params.negativePrompt,
    reference_image_url: params.referenceImageUrl,
    seed: params.seed,
    image_size: params.imageSize,
    id_weight: params.idWeight ?? 1,
    num_inference_steps: params.numInferenceSteps ?? 20,
    guidance_scale: params.guidanceScale ?? 4,
    enable_safety_checker: true,
  };
}

export async function generateImage(
  params: GenerateParams,
): Promise<{ image: GeneratedImage; seed: number }> {
  ensureConfigured();

  const input = buildInput(params);

  let data: FalImageResult;
  try {
    const result = await fal.subscribe(params.model, {
      input,
      logs: false,
    });
    data = result.data as FalImageResult;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new HttpError(502, `fal.ai generation failed: ${message}`, err);
  }

  const image = data.images?.[0] ?? data.image;
  if (!image?.url) {
    throw new HttpError(502, "fal.ai returned no image.", data);
  }

  return {
    image: {
      url: image.url,
      width: image.width,
      height: image.height,
      contentType: image.content_type ?? null,
    },
    seed: data.seed ?? params.seed,
  };
}
