/**
 * Comic art style presets. Each preset contributes a prompt suffix that steers the
 * base model towards a consistent comic look, plus a tuned negative prompt.
 * Keeping style in the prompt (rather than swapping models) keeps character
 * identity stable across panels.
 */
export interface StylePreset {
  id: string;
  label: string;
  promptSuffix: string;
  negativePrompt: string;
}

export const STYLE_PRESETS: Record<string, StylePreset> = {
  "american-comic": {
    id: "american-comic",
    label: "American Comic Book",
    promptSuffix:
      "american comic book art, bold black ink outlines, dynamic cel shading, halftone dots, vibrant saturated colors, dramatic lighting, high detail",
    negativePrompt:
      "photorealistic, 3d render, blurry, low quality, deformed, extra fingers, watermark, text, signature",
  },
  manga: {
    id: "manga",
    label: "Manga / Anime",
    promptSuffix:
      "manga style, clean line art, screentone shading, expressive eyes, black and white with subtle grey tones, sharp detail",
    negativePrompt:
      "photorealistic, 3d render, blurry, low quality, deformed, extra fingers, watermark, text, signature",
  },
  noir: {
    id: "noir",
    label: "Noir / Graphic Novel",
    promptSuffix:
      "gritty graphic novel style, high-contrast noir inking, deep shadows, dramatic chiaroscuro lighting, muted desaturated palette, heavy crosshatching",
    negativePrompt:
      "bright, cartoonish, blurry, low quality, deformed, extra fingers, watermark, text, signature",
  },
  cartoon: {
    id: "cartoon",
    label: "Western Cartoon",
    promptSuffix:
      "western cartoon style, clean thick outlines, flat vibrant colors, simple shading, playful expressive characters",
    negativePrompt:
      "photorealistic, 3d render, blurry, low quality, deformed, extra fingers, watermark, text, signature",
  },
  watercolor: {
    id: "watercolor",
    label: "Watercolor Comic",
    promptSuffix:
      "watercolor comic illustration, soft painterly washes, delicate ink linework, textured paper, gentle color bleeds",
    negativePrompt:
      "photorealistic, 3d render, harsh, blurry, low quality, deformed, extra fingers, watermark, text, signature",
  },
};

export const DEFAULT_STYLE = "american-comic";

export function resolveStyle(id: string | undefined): StylePreset {
  const key = id ?? DEFAULT_STYLE;
  const preset = STYLE_PRESETS[key];
  if (!preset) {
    throw new Error(
      `Unknown style preset "${key}". Available: ${Object.keys(STYLE_PRESETS).join(", ")}`,
    );
  }
  return preset;
}
