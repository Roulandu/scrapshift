import type { Kit } from "./model";
import { forgeTools } from "./forge-tools";
import { face } from "./forge-face";
import { spine } from "./forge-spine";
import { cowl } from "./forge-cowl";
export function forge(
  k: Kit,
  part: string,
  id: number,
  s: number,
  hi: boolean,
) {
  const tools = forgeTools(k, id, s, hi);
  if (part === "face") face(tools);
  else if (part === "spine") spine(tools);
  else if (part === "cowl") cowl(tools);
  else return false;
  return true;
}
