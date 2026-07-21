import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../config";
import { asyncHandler } from "../middleware/errorHandler";
import { upload } from "../middleware/upload";
import { uploadImage } from "../lib/fal";
import { characterStore } from "../lib/store";

export const charactersRouter = Router();

const createBodySchema = z.object({
  name: z.string().min(1, "name is required"),
  description: z.string().optional().default(""),
  // Optional: pass already-hosted image URLs instead of uploading files.
  referenceImageUrls: z
    .array(z.string().url())
    .optional(),
  seed: z.coerce.number().int().optional(),
});

/**
 * POST /api/characters
 * Register a character from reference photos.
 * Accepts either multipart/form-data with `images` files, or JSON with
 * `referenceImageUrls`. `name` is required; `description` reinforces identity.
 */
charactersRouter.post(
  "/",
  upload.array("images", 8),
  asyncHandler(async (req, res) => {
    const body = createBodySchema.parse(req.body);
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];

    let referenceImageUrls: string[] = body.referenceImageUrls ?? [];

    if (files.length > 0) {
      const uploaded = await Promise.all(
        files.map((f, i) =>
          uploadImage(f.buffer, f.mimetype, f.originalname || `ref-${i}.png`),
        ),
      );
      referenceImageUrls = [...referenceImageUrls, ...uploaded];
    }

    if (referenceImageUrls.length === 0) {
      throw new HttpError(
        400,
        "Provide at least one reference photo via `images` files or `referenceImageUrls`.",
      );
    }

    const character = await characterStore.create({
      name: body.name,
      description: body.description,
      referenceImageUrls,
      primaryReferenceUrl: referenceImageUrls[0],
      seed: body.seed,
    });

    res.status(201).json(character);
  }),
);

/** GET /api/characters — list all registered characters. */
charactersRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(await characterStore.list());
  }),
);

/** GET /api/characters/:id — fetch one character. */
charactersRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const character = await characterStore.get(req.params.id);
    if (!character) throw new HttpError(404, "Character not found.");
    res.json(character);
  }),
);

/** DELETE /api/characters/:id */
charactersRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const deleted = await characterStore.delete(req.params.id);
    if (!deleted) throw new HttpError(404, "Character not found.");
    res.status(204).send();
  }),
);
