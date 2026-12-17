// Compresses and resizes the static gallery photos in public/gallery IN PLACE.
// Filenames are kept identical so the URLs stored in the database keep working.
//
// Usage:  npm run optimize:images
//         npm run optimize:images -- --backup=../some/backup/dir
//
// Safe to run repeatedly: already-optimized images are skipped.
import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GALLERY_DIR = path.resolve(__dirname, "../public/gallery");

// Gallery tiles render at most ~400px wide; 1200px covers 3x (retina) screens.
const MAX_SIZE = 1200;
const JPEG_QUALITY = 75;
const SKIP_BELOW_BYTES = 400 * 1024;

const backupArg = process.argv.find((a) => a.startsWith("--backup="));
const backupDir = backupArg ? path.resolve(backupArg.split("=")[1]) : null;

const isJpeg = (f) => /\.(jpe?g)$/i.test(f);

async function main() {
  const files = (await fs.readdir(GALLERY_DIR)).filter(isJpeg);
  if (backupDir) await fs.mkdir(backupDir, { recursive: true });

  let before = 0;
  let after = 0;

  for (const file of files) {
    const fullPath = path.join(GALLERY_DIR, file);
    const original = await fs.readFile(fullPath);
    const meta = await sharp(original).metadata();
    before += original.length;

    const alreadySmall =
      original.length < SKIP_BELOW_BYTES &&
      Math.max(meta.width || 0, meta.height || 0) <= MAX_SIZE;
    if (alreadySmall) {
      after += original.length;
      console.log(`skip  ${file} (${Math.round(original.length / 1024)} KB)`);
      continue;
    }

    if (backupDir) await fs.writeFile(path.join(backupDir, file), original);

    const optimized = await sharp(original)
      .rotate() // bake in EXIF orientation from phone cameras before metadata is stripped
      .resize({ width: MAX_SIZE, height: MAX_SIZE, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: JPEG_QUALITY, mozjpeg: true, progressive: true })
      .toBuffer();

    await fs.writeFile(fullPath, optimized);
    after += optimized.length;
    console.log(
      `done  ${file}: ${Math.round(original.length / 1024)} KB -> ${Math.round(optimized.length / 1024)} KB`
    );
  }

  console.log(
    `\nTotal: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB across ${files.length} files`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
