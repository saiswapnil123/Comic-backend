import dotenv from "dotenv";

dotenv.config();

export interface AppConfig {
  port: number;
  falKey: string | undefined;
  corsOrigin: string;
  defaultModel: string;
  dataFile: string;
}

export const config: AppConfig = {
  port: parseInt(process.env.PORT ?? "8080", 10),
  falKey: process.env.FAL_KEY,
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  defaultModel: process.env.DEFAULT_MODEL ?? "fal-ai/flux-pulid",
  dataFile: process.env.DATA_FILE ?? "./data/characters.json",
};

export function assertFalConfigured(): void {
  if (!config.falKey) {
    throw new HttpError(
      503,
      "FAL_KEY is not configured. Set it in your environment (.env) before generating images.",
    );
  }
}

// Small typed HTTP error used throughout the app.
export class HttpError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = "HttpError";
  }
}
