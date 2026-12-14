import type { CapturePatch } from "./photoCapture";

export function captureLine(photo: CapturePatch) {
  return [
    photo.camera, photo.lens,
    photo.focalLength && `${photo.focalLength}mm`,
    photo.aperture && `f/${photo.aperture}`,
    photo.shutterSpeed && `${photo.shutterSpeed}s`,
    photo.iso && `ISO ${photo.iso}`,
  ].filter(Boolean).join(" · ");
}

/** Public metadata and vault previews use the same medium-specific summary. */
export type Capture = {
  isDigital?: boolean;
  sensorFormat?: string | null;
  filmStock?: string | null;
  filmFormat?: string | null;
  frameSize?: string | null;
};

export function captureSummary(roll: Capture) {
  const fields = roll.isDigital
    ? ["Digital", roll.sensorFormat]
    : [roll.filmStock, roll.filmFormat, roll.frameSize === roll.filmFormat ? null : roll.frameSize];
  return fields.filter(Boolean).join(" · ");
}
