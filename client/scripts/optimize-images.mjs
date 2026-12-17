// Compresses and resizes the static gallery photos in public/gallery IN PLACE,
// and generates responsive WebP variants (-400w.webp and -800w.webp) alongside each JPEG.
// Original JPEG filenames are preserved so URLs stored in the database keep working.
//
// Usage:  npm run optimize:images
//         npm run optimize:images -- --backup=../some/backup/dir
//         npm run optimize:images -- --source=../some/originals/dir
//
// Safe to run repeatedly: already-optimized JPEGs and existing WebP variants are skipped
// unless --source is passed.
import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GALLERY_DIR = path.resolve(__dirname, "../public/gallery");

const MAX_JPEG_SIZE = 1200;
const JPEG_QUALITY = 75;
const WEBP_WIDTHS = [
  { width: 400, quality: 74 },
  { width: 800, quality: 78 },
];
const SKIP_BELOW_BYTES = 400 * 1024;

const backupArg = process.argv.find((a) => a.startsWith("--backup="));
const backupDir = backupArg ? path.resolve(backupArg.split("=")[1]) : null;

const sourceArg = process.argv.find((a) => a.startsWith("--source="));
const sourceDir = sourceArg ? path.resolve(sourceArg.split("=")[1]) : null;

const isJpeg = (f) => /\.(jpe?g)$/i.test(f);

async function fileExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const readDir = sourceDir || GALLERY_DIR;
  const files = (await fs.readdir(readDir)).filter(isJpeg);
  if (backupDir) await fs.mkdir(backupDir, { recursive: true });

  let jpegTotal = 0;
  let webp400Total = 0;
  let webp800Total = 0;

  for (const file of files) {
    const srcPath = path.join(readDir, file);
    const destJpegPath = path.join(GALLERY_DIR, file);
    const inputBuf = await fs.readFile(srcPath);
    const meta = await sharp(inputBuf).metadata();

    const shouldReencodeJpeg =
      Boolean(sourceDir) ||
      inputBuf.length >= SKIP_BELOW_BYTES ||
      Math.max(meta.width || 0, meta.height || 0) > MAX_JPEG_SIZE;

    if (shouldReencodeJpeg) {
      if (backupDir && !sourceDir) {
        await fs.writeFile(path.join(backupDir, file), inputBuf);
      }
      const optimizedJpeg = await sharp(inputBuf)
        .rotate()
        .resize({
          width: MAX_JPEG_SIZE,
          height: MAX_JPEG_SIZE,
          fit: "inside",
          withoutEnlargement: true,
        })
        .jpeg({ quality: JPEG_QUALITY, mozjpeg: true, progressive: true })
        .toBuffer();
      await fs.writeFile(destJpegPath, optimizedJpeg);
      jpegTotal += optimizedJpeg.length;
    } else {
      const existing = await fs.stat(destJpegPath);
      jpegTotal += existing.size;
    }

    const baseName = file.replace(/\.jpe?g$/i, "");
    for (const { width, quality } of WEBP_WIDTHS) {
      const webpPath = path.join(GALLERY_DIR, `${baseName}-${width}w.webp`);
      if (!sourceDir && (await fileExists(webpPath))) {
        const st = await fs.stat(webpPath);
        if (width === 400) webp400Total += st.size;
        if (width === 800) webp800Total += st.size;
        continue;
      }
      const webpBuf = await sharp(inputBuf)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality, effort: 5 })
        .toBuffer();
      await fs.writeFile(webpPath, webpBuf);
      if (width === 400) webp400Total += webpBuf.length;
      if (width === 800) webp800Total += webpBuf.length;
    }
  }

  console.log(
    `Processed ${files.length} gallery photos:\n` +
      `  1200px JPEGs : ${(jpegTotal / 1048576).toFixed(2)} MB total\n` +
      `   800w  WebPs : ${(webp800Total / 1048576).toFixed(2)} MB total (~${Math.round(webp800Total / files.length / 1024)} KB avg)\n` +
      `   400w  WebPs : ${(webp400Total / 1048576).toFixed(2)} MB total (~${Math.round(webp400Total / files.length / 1024)} KB avg)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
