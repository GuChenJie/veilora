import {
  BadRequestException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

export const maxUploadBytes = 20 * 1024 * 1024;
const maxPixels = 50_000_000;
const sizes = { thumbnail: 800, regular: 1600, large: 2400 } as const;
const formats = new Map([
  ["jpeg", "image/jpeg"],
  ["png", "image/png"],
  ["webp", "image/webp"],
]);

function animatedPng(bytes: Buffer) {
  for (let offset = 8; offset + 12 <= bytes.length;) {
    if (bytes.toString("ascii", offset + 4, offset + 8) === "acTL") return true;
    offset += 12 + bytes.readUInt32BE(offset);
  }
  return false;
}

@Injectable()
export class MediaService {
  private readonly root = resolve(process.env.MEDIA_DIR ?? "../../media");
  async prepare(bytes: Buffer | undefined) {
    if (!bytes?.length)
      throw new BadRequestException("Select a JPEG, PNG or WebP image");
    if (bytes.length > maxUploadBytes)
      throw new BadRequestException("Image exceeds 20 MB");
    let info: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
    try {
      info = await sharp(bytes, { limitInputPixels: false }).metadata();
    } catch {
      throw new BadRequestException("Invalid image");
    }
    const mime = formats.get(info.format ?? "");
    if (!mime || !info.width || !info.height)
      throw new BadRequestException("Only JPEG, PNG and WebP are supported");
    if ((info.pages ?? 1) > 1 || (info.format === "png" && animatedPng(bytes)))
      throw new BadRequestException("Animated images are not supported");
    if (info.width * info.height > maxPixels)
      throw new BadRequestException("Image exceeds 50 million pixels");
    const imageId = randomUUID();
    const dir = resolve(this.root, imageId);
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const originalKey = `${imageId}/original`;
    const outputs = [];
    try {
      await writeFile(this.path(originalKey), bytes, { mode: 0o600 });
      for (const [kind, size] of Object.entries(sizes) as [
        keyof typeof sizes,
        number,
      ][]) {
        const storageKey = `${imageId}/${kind}.webp`;
        let output: Awaited<ReturnType<ReturnType<typeof sharp>["toFile"]>>;
        try {
          output = await sharp(bytes, { limitInputPixels: maxPixels })
            .autoOrient()
            .resize({
              width: size,
              height: size,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality: 84 })
            .toFile(this.path(storageKey));
        } catch {
          throw new BadRequestException("Image could not be decoded");
        }
        outputs.push({
          imageId,
          kind,
          storageKey,
          mime: "image/webp",
          width: output.width,
          height: output.height,
        });
      }
      return {
        id: imageId,
        originalKey,
        mime,
        width: info.autoOrient.width,
        height: info.autoOrient.height,
        byteSize: bytes.length,
        outputs,
      };
    } catch (error) {
      await this.discard(imageId);
      throw error;
    }
  }
  private path(key: string) {
    if (
      !/^[\da-f-]{36}\/(original|(?:thumbnail|regular|large)\.webp)$/.test(key)
    )
      throw new NotFoundException();
    return resolve(this.root, key);
  }
  async discard(id: string) {
    await rm(resolve(this.root, id, "original"), { force: true });
    await Promise.all(
      Object.keys(sizes).map((name) =>
        rm(resolve(this.root, id, `${name}.webp`), { force: true }),
      ),
    );
  }
  async stream(key: string, mime: string) {
    const path = this.path(key);
    const file = await stat(path).catch(() => null);
    if (!file?.isFile()) throw new NotFoundException();
    return new StreamableFile(createReadStream(path), {
      type: mime,
      length: file.size,
    });
  }
}
