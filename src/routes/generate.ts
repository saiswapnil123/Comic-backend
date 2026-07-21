import { Router } from "express";
import { z } from "zod";
import { randomUUID } from "crypto";
import { config, HttpError } from "../config";
import { asyncHandler } from "../middleware/errorHandler";
import { characterStore } from "../lib/store";
import { generateImage } from "../lib/fal";
import { resolveStyle, DEFAULT_STYLE } from "../lib/styles";
import { buildPanelPrompt } from "../lib/prompt";
import { Comic, Panel } from "../types";

export const generateRouter = Router();

const imageSizeSchema = z
  .enum([
    "square_hd",
    "square",
    "portrait_4_3",
    "portrait_16_9",
    "landscape_4_3",
    "landscape_16_9",
  ])
  .default("landscape_4_3");

const supportedModels = z
  .enum(["fal-ai/flux-pulid", "fal-ai/ip-adapter-face-id"])
  .optional();

const panelSpecSchema = z.object({
  characterId: z.string().optional(),
  description: z.string().min(1, "each panel needs a description"),
  caption: z.string().optional(),
  seed: z.coerce.number().int().optional(),
});

async function renderPanel(options: {
  index: number;
  characterId: string;
  description: string;
  caption?: string;
  styleId: string;
  imageSize: z.infer<typeof imageSizeSchema>;
  model: string;
  seedOverride?: number;
  idWeight?: number;
}): Promise<Panel> {
  const character = await characterStore.get(options.characterId);
  if (!character) {
    throw new HttpError(404, `Character not found: ${options.characterId}`);
  }

  const style = resolveStyle(options.styleId);
  const prompt = buildPanelPrompt({
    character,
    sceneDescription: options.description,
    style,
  });
  const seed = options.seedOverride ?? character.seed;

  const { image, seed: usedSeed } = await generateImage({
    model: options.model,
    prompt,
    negativePrompt: style.negativePrompt,
    referenceImageUrl: character.primaryReferenceUrl,
    seed,
    imageSize: options.imageSize,
    idWeight: options.idWeight,
  });

  return {
    index: options.index,
    description: options.description,
    caption: options.caption,
    characterId: character.id,
    prompt,
    seed: usedSeed,
    image,
  };
}

const panelBodySchema = z.object({
  characterId: z.string().min(1, "characterId is required"),
  description: z.string().min(1, "description is required"),
  caption: z.string().optional(),
  style: z.string().optional().default(DEFAULT_STYLE),
  imageSize: imageSizeSchema,
  model: supportedModels,
  seed: z.coerce.number().int().optional(),
  idWeight: z.coerce.number().min(0).max(3).optional(),
});

/** POST /api/panels — generate a single consistent comic panel. */
generateRouter.post(
  "/panels",
  asyncHandler(async (req, res) => {
    const body = panelBodySchema.parse(req.body);
    const panel = await renderPanel({
      index: 0,
      characterId: body.characterId,
      description: body.description,
      caption: body.caption,
      styleId: body.style,
      imageSize: body.imageSize,
      model: body.model ?? config.defaultModel,
      seedOverride: body.seed,
      idWeight: body.idWeight,
    });
    res.json(panel);
  }),
);

const comicBodySchema = z.object({
  title: z.string().optional().default("Untitled Comic"),
  // Default character applied to any panel that doesn't specify its own.
  characterId: z.string().optional(),
  style: z.string().optional().default(DEFAULT_STYLE),
  imageSize: imageSizeSchema,
  model: supportedModels,
  idWeight: z.coerce.number().min(0).max(3).optional(),
  panels: z.array(panelSpecSchema).min(1, "at least one panel is required"),
});

/**
 * POST /api/comics — generate a full multi-panel comic.
 * Panels are rendered sequentially to keep ordering deterministic and to avoid
 * hammering the fal.ai rate limits.
 */
generateRouter.post(
  "/comics",
  asyncHandler(async (req, res) => {
    const body = comicBodySchema.parse(req.body);
    const model = body.model ?? config.defaultModel;

    const panels: Panel[] = [];
    for (let i = 0; i < body.panels.length; i++) {
      const spec = body.panels[i];
      const characterId = spec.characterId ?? body.characterId;
      if (!characterId) {
        throw new HttpError(
          400,
          `Panel ${i} has no characterId and no default characterId was provided.`,
        );
      }
      const panel = await renderPanel({
        index: i,
        characterId,
        description: spec.description,
        caption: spec.caption,
        styleId: body.style,
        imageSize: body.imageSize,
        model,
        seedOverride: spec.seed,
        idWeight: body.idWeight,
      });
      panels.push(panel);
    }

    const comic: Comic = {
      id: randomUUID(),
      title: body.title,
      stylePreset: body.style,
      panels,
      createdAt: new Date().toISOString(),
    };

    res.json(comic);
  }),
);
