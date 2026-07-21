import { Router } from "express";
import { config } from "../config";
import { STYLE_PRESETS } from "../lib/styles";

export const metaRouter = Router();

/** GET /api/health — liveness + whether fal is configured. */
metaRouter.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    falConfigured: Boolean(config.falKey),
    defaultModel: config.defaultModel,
  });
});

/** GET /api/styles — list available comic style presets. */
metaRouter.get("/styles", (_req, res) => {
  res.json(
    Object.values(STYLE_PRESETS).map(({ id, label, promptSuffix }) => ({
      id,
      label,
      promptSuffix,
    })),
  );
});

/** GET /api/models — list supported identity/generation models. */
metaRouter.get("/models", (_req, res) => {
  res.json([
    {
      id: "fal-ai/flux-pulid",
      label: "Flux PuLID (best identity, Flux.1-dev)",
      default: config.defaultModel === "fal-ai/flux-pulid",
    },
    {
      id: "fal-ai/ip-adapter-face-id",
      label: "IP-Adapter FaceID (SDXL)",
      default: config.defaultModel === "fal-ai/ip-adapter-face-id",
    },
  ]);
});
