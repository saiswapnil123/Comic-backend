import { Character } from "../types";
import { StylePreset } from "./styles";

/**
 * Compose the final prompt for a panel. Order matters: subject/identity first,
 * then the scene action, then the style suffix. Reinforcing the character
 * description on every panel improves cross-panel consistency.
 */
export function buildPanelPrompt(options: {
  character: Character;
  sceneDescription: string;
  style: StylePreset;
}): string {
  const { character, sceneDescription, style } = options;
  const parts = [
    character.description
      ? `${character.name}, ${character.description}`
      : character.name,
    sceneDescription.trim(),
    style.promptSuffix,
    "single comic panel, coherent character design, consistent face",
  ].filter(Boolean);
  return parts.join(", ");
}
