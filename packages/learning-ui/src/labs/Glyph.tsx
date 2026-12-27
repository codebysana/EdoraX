"use client";

// Renders a component kind's architectural icon, switching smoothly between filled
// role icons (Plain mode) and official AWS service emblems (AWS mode).

import type { ComponentKind } from "./catalog";
import { roleOf } from "./catalog";
import type { NameMode } from "./aws-names";
import { Glyph, KIND_BRAND_ICON } from "../lab-ui";
import { useNames } from "./names-context";

export function KindGlyph({
  kind,
  size = 18,
  mode,
}: {
  kind: ComponentKind;
  size?: number;
  mode?: NameMode;
}) {
  const names = useNames();
  const activeMode = mode ?? names.mode;
  const brand = activeMode === "aws" || kind.startsWith("aws-") ? KIND_BRAND_ICON[kind] : undefined;
  return <Glyph role={roleOf(kind)} size={size} brand={brand} />;
}
