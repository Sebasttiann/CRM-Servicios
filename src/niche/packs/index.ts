import abogados from "./abogados.json";
import dental from "./dental.json";
import { nichePackSchema, type NichePack } from "../schema";

/**
 * Paquetes incluidos en el repo. Para añadir uno nuevo: crea `<nicho>.json` aquí
 * y regístralo abajo (la skill `adaptar-a-nicho` de Claude Code lo hace por ti).
 */
const raw = { dental, abogados } as const;

export type BundledNicheKey = keyof typeof raw;

export const bundledNiches = Object.fromEntries(
  Object.entries(raw).map(([key, value]) => [key, nichePackSchema.parse(value)]),
) as Record<BundledNicheKey, NichePack>;

export function listBundledNiches() {
  return Object.values(bundledNiches).map((p) => ({ key: p.key, label: p.label }));
}
