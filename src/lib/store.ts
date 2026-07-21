import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { config } from "../config";
import { Character } from "../types";

/**
 * Tiny JSON-file-backed store for character metadata. This keeps the backend
 * dependency-free for local use; swap for a real database in production.
 */
class CharacterStore {
  private characters = new Map<string, Character>();
  private loaded = false;

  private async load(): Promise<void> {
    if (this.loaded) return;
    try {
      const raw = await fs.readFile(config.dataFile, "utf-8");
      const parsed = JSON.parse(raw) as Character[];
      for (const c of parsed) this.characters.set(c.id, c);
    } catch (err) {
      const e = err as NodeJS.ErrnoException;
      if (e.code !== "ENOENT") throw err;
    }
    this.loaded = true;
  }

  private async persist(): Promise<void> {
    const dir = path.dirname(config.dataFile);
    await fs.mkdir(dir, { recursive: true });
    const data = JSON.stringify([...this.characters.values()], null, 2);
    await fs.writeFile(config.dataFile, data, "utf-8");
  }

  async create(
    input: Omit<Character, "id" | "createdAt" | "seed"> & { seed?: number },
  ): Promise<Character> {
    await this.load();
    const character: Character = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      seed: input.seed ?? Math.floor(Math.random() * 2_147_483_647),
      name: input.name,
      description: input.description,
      referenceImageUrls: input.referenceImageUrls,
      primaryReferenceUrl: input.primaryReferenceUrl,
    };
    this.characters.set(character.id, character);
    await this.persist();
    return character;
  }

  async list(): Promise<Character[]> {
    await this.load();
    return [...this.characters.values()].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
  }

  async get(id: string): Promise<Character | undefined> {
    await this.load();
    return this.characters.get(id);
  }

  async delete(id: string): Promise<boolean> {
    await this.load();
    const existed = this.characters.delete(id);
    if (existed) await this.persist();
    return existed;
  }
}

export const characterStore = new CharacterStore();
