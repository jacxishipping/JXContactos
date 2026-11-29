import type { StackFocus } from "@/lib/engineering/types";

export const STACK_FOCUS_IDS = [
  "nextjs",
  "vercel",
  "react",
  "typescript",
  "ai_sdk",
  "database",
  "general",
] as const satisfies readonly StackFocus[];

export const STACK_FOCUS_LABELS: Record<StackFocus, string> = {
  nextjs: "Next.js",
  vercel: "Vercel",
  react: "React",
  typescript: "TypeScript",
  ai_sdk: "AI SDK",
  database: "Database / Postgres",
  general: "General stack",
};

export function isStackFocus(value: unknown): value is StackFocus {
  return (
    typeof value === "string" &&
    (STACK_FOCUS_IDS as readonly string[]).includes(value)
  );
}

export type StackHint = {
  id: string;
  label: string;
  description: string;
  /** Suggested environment keys to look for in intake. */
  environmentKeys: string[];
};

const SHARED_HINTS: StackHint[] = [
  {
    id: "repro_clarity",
    label: "Reproduction clarity",
    description: "Whether steps to reproduce are present in the intake",
    environmentKeys: ["repro_steps", "error_message"],
  },
  {
    id: "env_completeness",
    label: "Environment completeness",
    description: "Runtime, framework versions, and deploy target if stated",
    environmentKeys: ["runtime", "node", "deploy_target"],
  },
];

const BY_STACK: Record<StackFocus, StackHint[]> = {
  nextjs: [
    ...SHARED_HINTS,
    {
      id: "router_mode",
      label: "App vs Pages Router",
      description: "Router mode only if stated — never assume",
      environmentKeys: ["router", "next_version", "app_router"],
    },
    {
      id: "rendering",
      label: "Rendering / caching",
      description: "SSR/SSG/ISR/cache notes only when present in intake",
      environmentKeys: ["rendering", "cache", "dynamic"],
    },
  ],
  vercel: [
    ...SHARED_HINTS,
    {
      id: "deploy_surface",
      label: "Deploy surface",
      description: "Project, env, preview vs production if stated",
      environmentKeys: ["project", "environment", "preview"],
    },
    {
      id: "build_logs",
      label: "Build / runtime logs",
      description: "Error excerpts from build or function logs if provided",
      environmentKeys: ["build_error", "function_log"],
    },
  ],
  react: [
    ...SHARED_HINTS,
    {
      id: "react_version",
      label: "React version / compiler",
      description: "Version and compiler usage only if stated",
      environmentKeys: ["react_version", "react_compiler"],
    },
  ],
  typescript: [
    ...SHARED_HINTS,
    {
      id: "ts_config",
      label: "TypeScript config",
      description: "strictness / module settings only if stated",
      environmentKeys: ["ts_version", "strict", "module"],
    },
  ],
  ai_sdk: [
    ...SHARED_HINTS,
    {
      id: "ai_sdk_surface",
      label: "AI SDK surface",
      description: "streamText / generateObject / tools usage if stated",
      environmentKeys: ["ai_sdk_version", "model", "tools"],
    },
  ],
  database: [
    ...SHARED_HINTS,
    {
      id: "db_driver",
      label: "DB driver / ORM",
      description: "Postgres provider, ORM, connection mode if stated",
      environmentKeys: ["orm", "provider", "connection"],
    },
  ],
  general: SHARED_HINTS,
};

export function listStackHints(stackFocus: StackFocus): StackHint[] {
  return BY_STACK[stackFocus] ?? SHARED_HINTS;
}
