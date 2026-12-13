import archive from "./digitalCameras.json";
import { filmCameras } from "./filmCameras";
import type { CatalogEntry } from "./metadataSearch";

// Camera entries carry the medium so a model found from either side of the
// switch can open the right fields. Some models have no reliable sensor data.
const rows = archive.cameras as [string, number, string, ...string[]][];
const featured = new Set(["Canon EOS R8", "Sony a7 IV", "Fujifilm X-T5", "Nikon Z6 III", "Ricoh GR III"]);
export const digitalCameras: CatalogEntry[] = rows.map(([name, , sensor, ...aliases]) => ({
  name, aliases, isDigital: true, featured: featured.has(name),
  sensorFormat: sensor || undefined,
  detail: sensor ? "Digital · " + sensor : "Digital",
}));

const film = filmCameras.map((item) => ({ ...item, isDigital: false, detail: "Film" }));
const filmFirst = [...film, ...digitalCameras];
const digitalFirst = [...digitalCameras, ...film];

export function cameraCatalog(isDigital: boolean) {
  return isDigital ? digitalFirst : filmFirst;
}

const commonSensors: CatalogEntry[] = [
  { name: "Full frame", aliases: ["full-frame", "35mm", "FF", "36x24", "24x36", "FX"] },
  { name: "APS-C", aliases: ["crop", "DX", "APSC"] },
  { name: "Micro Four Thirds", aliases: ["M43", "MFT", "Micro 4/3", "M4/3"] },
  { name: "Medium format", aliases: ["MF", "GFX", "44x33", "33x44", "54x40"] },
  { name: "1-inch", aliases: ["1 inch", "1 type"] },
  { name: "Four Thirds", aliases: ["4/3", "43"] },
  { name: "APS-H" },
  { name: "Super 35", aliases: ["S35"] },
];
const sensors = new Map(commonSensors.map((item) => [item.name, item]));
for (const { sensorFormat } of digitalCameras) {
  if (sensorFormat && !sensors.has(sensorFormat)) sensors.set(sensorFormat, { name: sensorFormat });
}
export const sensorFormats = [...sensors.values()];
