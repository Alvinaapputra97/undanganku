import starterTemplateData from "./starter-template-data.json";
import { getAdatKeyFromThemeConfig } from "./adat-theme-presets";
import type { AdatKey } from "./adat-content";

export type StarterTemplate = {
  id: string;
  name: string;
  category: string;
  region: string;
  description: string;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    accent: string;
  };
  layout: string;
  ornament: string;
  preview: string;
  adatKey?: AdatKey;
};

export const starterTemplates = starterTemplateData satisfies StarterTemplate[];

const existingThemeAliases: Record<string, string> = {
  "joglo-royal": "jawa-classic",
  "sunda-garden": "sunda-natural",
  "minang-red-gold": "minang-elegance",
  "bali-tropical": "bali-heritage",
  "nusantara-minimal": "minimalist-elegant",
};

export function resolveStarterTemplate(
  theme: {
    slug: string;
    name: string;
    description?: string | null;
    primaryColor: string;
    secondaryColor?: string | null;
    config?: unknown;
    adatKey?: string | null;
  },
): StarterTemplate {
  const adatKey = getAdatKeyFromThemeConfig(theme.adatKey
    ? { adatKey: theme.adatKey }
    : theme.config) ?? undefined;
  const templateId = existingThemeAliases[theme.slug] ?? theme.slug.replace(/^starter-/, "");
  const template = starterTemplates.find((item) => item.id === templateId)
    ?? (adatKey ? starterTemplates.find((item) => item.layout === "traditional") : undefined)
    ?? starterTemplates[6];

  return {
    ...template,
    adatKey,
    name: theme.name,
    description: theme.description ?? template.description,
    colors: {
      ...template.colors,
      primary: theme.primaryColor,
      secondary: theme.secondaryColor ?? template.colors.secondary,
    },
  };
}
