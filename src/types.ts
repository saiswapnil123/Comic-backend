export interface Character {
  id: string;
  name: string;
  /** Free-text physical description appended to every prompt to reinforce identity. */
  description: string;
  /** Reference photos uploaded to fal storage (public URLs). */
  referenceImageUrls: string[];
  /** The single reference image used to drive identity generation. */
  primaryReferenceUrl: string;
  /** Stable seed reused across panels to maximise visual consistency. */
  seed: number;
  createdAt: string;
}

export interface GeneratedImage {
  url: string;
  width?: number;
  height?: number;
  contentType?: string | null;
}

export type ImageSizePreset =
  | "square_hd"
  | "square"
  | "portrait_4_3"
  | "portrait_16_9"
  | "landscape_4_3"
  | "landscape_16_9";

export interface Panel {
  index: number;
  /** The scene / action description supplied by the caller. */
  description: string;
  /** Dialogue or caption text (returned as metadata; not burned into the image). */
  caption?: string;
  characterId: string;
  prompt: string;
  seed: number;
  image: GeneratedImage;
}

export interface Comic {
  id: string;
  title: string;
  stylePreset: string;
  panels: Panel[];
  createdAt: string;
}
