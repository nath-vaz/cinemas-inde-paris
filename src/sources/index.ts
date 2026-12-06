import type { Source } from "../types.js";
import { cineastes } from "./cineastes.js";
import { clubEtoile } from "./clubEtoile.js";
import { cotecineSources } from "./cotecine.js";
import { cotecineVadSources } from "./cotecineVad.js";
import { dulacSources } from "./dulac.js";
import { studioGalande } from "./galande.js";
import { grandAction } from "./grandAction.js";
import { champo } from "./scareOpenData.js";
import { studio28 } from "./studio28.js";
import { webediaSources } from "./webedia.js";

export const sources: Source[] = [
  champo,
  grandAction,
  cineastes,
  studioGalande,
  studio28,
  clubEtoile,
  ...cotecineSources,
  ...cotecineVadSources,
  ...webediaSources,
  ...dulacSources,
];
