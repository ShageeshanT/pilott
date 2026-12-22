/** Makes a picture small enough to send and store, in the browser. Its shape stays the same. */
export async function shrinkImage(file: File, longSide = 1080): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("That file isn't a picture we can read. Try a JPG or PNG."));
      i.src = url;
    });
    const scale = Math.min(1, longSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    // A see-through picture saved as JPEG would turn black.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const encode = (type: string, quality: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
    // Safari cannot write WebP and hands back a PNG instead.
    const webp = await encode("image/webp", 0.82);
    const blob = webp?.type === "image/webp" ? webp : await encode("image/jpeg", 0.82);
    if (!blob) throw new Error("Couldn't read that picture.");
    return new File([blob], blob.type === "image/webp" ? "picture.webp" : "picture.jpg", { type: blob.type });
  } finally {
    URL.revokeObjectURL(url);
  }
}
