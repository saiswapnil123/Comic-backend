import express from "express";
import cors from "cors";
import { config } from "./config";
import { errorHandler } from "./middleware/errorHandler";
import { charactersRouter } from "./routes/characters";
import { generateRouter } from "./routes/generate";
import { metaRouter } from "./routes/meta";

export function createApp(): express.Express {
  const app = express();

  app.use(
    cors({
      origin: config.corsOrigin === "*" ? true : config.corsOrigin.split(","),
    }),
  );
  app.use(express.json({ limit: "2mb" }));

  app.use("/api", metaRouter);
  app.use("/api/characters", charactersRouter);
  app.use("/api", generateRouter);

  app.get("/", (_req, res) => {
    res.json({
      name: "comic-backend",
      description:
        "Consistent comic-book generator API (identity-preserving panels via fal.ai).",
      endpoints: [
        "GET  /api/health",
        "GET  /api/styles",
        "GET  /api/models",
        "POST /api/characters",
        "GET  /api/characters",
        "GET  /api/characters/:id",
        "DELETE /api/characters/:id",
        "POST /api/panels",
        "POST /api/comics",
      ],
    });
  });

  app.use(errorHandler);
  return app;
}

// Only start listening when run directly (keeps the app importable for tests).
if (require.main === module) {
  const app = createApp();
  app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`comic-backend listening on http://localhost:${config.port}`);
    if (!config.falKey) {
      // eslint-disable-next-line no-console
      console.warn(
        "⚠  FAL_KEY is not set — generation endpoints will return 503 until you configure it.",
      );
    }
  });
}
