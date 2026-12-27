"use client";

// Offline-bundled Iconify icons for lab architectural roles, AWS service emblems,
// and filled UI controls. Uses `@iconify/react/offline` with `ssr` so Next.js and
// offline Electron builds render consistent vectors with zero network dependency.

import { useId } from "react";
import { Icon } from "@iconify/react/offline";
import type { LabRole } from "./bench";
import {
  BRAND_ICONIFY,
  ROLE_ICONIFY,
  UI_ICONIFY,
  type LabBrandIconKey,
  type LabUiIconKey,
} from "./iconify-icons";

export type { LabBrandIconKey, LabUiIconKey };

/** Official brand icons matched to component kinds (used in AWS mode and cloud-specific labs). */
export const KIND_BRAND_ICON: Record<string, LabBrandIconKey> = {
  dns: "aws-route53",
  cdn: "aws-cloudfront",
  waf: "aws-waf",
  "rate-limiter": "aws-waf",
  "load-balancer": "aws-elb",
  "api-gateway": "aws-api-gateway",
  "app-server": "aws-ec2",
  worker: "aws-lambda",
  cache: "aws-elasticache",
  database: "aws-rds",
  nosql: "aws-dynamodb",
  search: "aws-open-search",
  queue: "aws-sqs",
  stream: "aws-kinesis",
  "object-storage": "aws-s3",
  "aws-route53": "aws-route53",
  "aws-cloudfront": "aws-cloudfront",
  "aws-waf": "aws-waf",
  "aws-alb": "aws-elb",
  "aws-nlb": "aws-elb",
  "aws-api-gateway": "aws-api-gateway",
  "aws-ec2-asg": "aws-ec2",
  "aws-fargate": "aws-fargate",
  "aws-lambda": "aws-lambda",
  "aws-elasticache": "aws-elasticache",
  "aws-rds": "aws-rds",
  "aws-dynamodb": "aws-dynamodb",
  "aws-opensearch": "aws-open-search",
  "aws-sqs": "aws-sqs",
  "aws-kinesis": "aws-kinesis",
  "aws-s3": "aws-s3",
};

function scopeSvgIds(body: string, uid: string): string {
  return body
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="g-${uid}-${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#g-${uid}-${id})`)
    .replace(/href="#([^"]+)"/g, (_, id) => `href="#g-${uid}-${id}"`);
}

/** Architectural icon for a board component: official brand emblem when active, otherwise filled Phosphor role icon. */
export function Glyph({
  role,
  size = 18,
  brand,
}: {
  role: LabRole;
  size?: number;
  brand?: LabBrandIconKey;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const icon = brand ? BRAND_ICONIFY[brand] : ROLE_ICONIFY[role];
  // Icons with embedded `<defs>` / gradient IDs use deterministic React `useId()` scoping instead of
  // `@iconify/react`'s counter-based `replaceIDs()` so SSR and client hydration match byte-for-byte.
  if (icon.body.includes("id=")) {
    const w = icon.width ?? 24;
    const h = icon.height ?? 24;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${w} ${h}`}
        width={size}
        height={size}
        aria-hidden
        className="shrink-0"
        dangerouslySetInnerHTML={{ __html: scopeSvgIds(icon.body, uid) }}
      />
    );
  }
  return (
    <Icon
      icon={icon}
      width={size}
      height={size}
      ssr
      aria-hidden
      className="shrink-0"
    />
  );
}

/** Filled UI control/status icon from the shared offline Iconify bundle. */
export function UiIcon({
  name,
  size = 16,
  className = "",
  label,
}: {
  name: LabUiIconKey;
  size?: number;
  className?: string;
  label?: string;
}) {
  return (
    <Icon
      icon={UI_ICONIFY[name]}
      width={size}
      height={size}
      ssr
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={`shrink-0 ${className}`.trim()}
    />
  );
}
