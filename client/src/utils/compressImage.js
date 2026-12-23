/**
 * Resizes and compresses large browser File images before upload so phone camera
 * shots (5-12 MB) upload quickly, stay sharp on retina screens, and keep page loads fast.
 */
export async function compressImageFile(file, { maxSide = 1400, quality = 0.82 } = {}) {
  if (!file || typeof window === "undefined" || !file.type?.startsWith("image/")) {
    return file;
  }
  // Keep animated GIFs or already-tiny files untouched
  if (file.type === "image/gif" || file.size <= 300 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxSide || height > maxSide) {
        const ratio = Math.min(maxSide / width, maxSide / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      const outType = file.type === "image/png" ? "image/webp" : "image/jpeg";
      const outExt = outType === "image/webp" ? ".webp" : ".jpg";
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, "");
          resolve(new File([blob], `${baseName}${outExt}`, { type: outType }));
        },
        outType,
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}
