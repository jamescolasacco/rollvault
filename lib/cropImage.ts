/**
 * Draw directly from the decoded preview. Even for a large scan this only
 * allocates a 400px square canvas. The server performs the JPEG encoding.
 */
export async function getCroppedImg(
  image: HTMLImageElement,
  crop: { x: number; y: number; width: number; height: number }
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 400;
  const ctx = canvas.getContext("2d");
  if (!ctx || !image.naturalWidth || !crop.width || !crop.height) {
    throw new Error("Couldn't read that crop.");
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Couldn't prepare that avatar."));
    }, "image/png");
  });
}
