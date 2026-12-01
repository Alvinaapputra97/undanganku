import "server-only";

import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { invitationThemes, themeCategories } from "@/lib/db/schema";
import { getAdatKeyFromThemeConfig } from "@/lib/adat-theme-presets";
import type { AdatKey } from "@/lib/adat-content";

export type WeddingTheme = {
  slug: string;
  name: string;
  region: string;
  category: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  image: string;
  adatKey: AdatKey | null;
};

export async function getWeddingThemes(includeInactive = false): Promise<WeddingTheme[]> {
  const themes = await db
    .select({
      slug: invitationThemes.slug,
      name: invitationThemes.name,
      description: invitationThemes.description,
      primaryColor: invitationThemes.primaryColor,
      secondaryColor: invitationThemes.secondaryColor,
      previewUrl: invitationThemes.previewUrl,
      config: invitationThemes.config,
      categoryName: themeCategories.name,
      categorySlug: themeCategories.slug,
    })
    .from(invitationThemes)
    .innerJoin(themeCategories, eq(invitationThemes.categoryId, themeCategories.id))
    .where(includeInactive
      ? isNull(invitationThemes.deletedAt)
      : and(isNull(invitationThemes.deletedAt), eq(invitationThemes.isActive, true)))
    .orderBy(asc(themeCategories.sortOrder), asc(invitationThemes.name));

  return themes.map((theme) => ({
    slug: theme.slug,
    name: theme.name,
    region: theme.categoryName,
    category: theme.categorySlug,
    description: theme.description ?? "",
    primaryColor: theme.primaryColor,
    secondaryColor: theme.secondaryColor ?? theme.primaryColor,
    accentColor: theme.secondaryColor ?? theme.primaryColor,
    image: theme.previewUrl ?? "/images/wedding-couple.svg",
    adatKey: getAdatKeyFromThemeConfig(theme.config),
  }));
}
