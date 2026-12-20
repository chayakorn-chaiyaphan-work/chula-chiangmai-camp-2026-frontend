// Encode sequentially in the caller so a phone never needs several full-size
// camera images decoded at once. Keep the original if the browser lacks a codec.
const MAX_EDGE = 1600;
const SMALL_FILE = 256 * 1024;

export async function compressEvidence(file: File): Promise<File> {
  if (file.size <= SMALL_FILE || typeof createImageBitmap !== "function") return file;

  let image: ImageBitmap | undefined;
  let canvas: HTMLCanvasElement | undefined;
  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
    canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const mime = file.type === "image/jpeg" || file.type === "image/heic" ? "image/jpeg" : "image/webp";
    const blob = await new Promise<Blob | null>(resolve => canvas!.toBlob(resolve, mime, 0.82));
    if (!blob || blob.size >= file.size || blob.type !== mime) return file;
    const ext = mime === "image/jpeg" ? "jpg" : "webp";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + "." + ext, {
      type: mime,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    image?.close();
    if (canvas) canvas.width = canvas.height = 0;
  }
}
