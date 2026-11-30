import "server-only";

import { prisma } from "@/lib/prisma";

export type WeddingTheme = {
  slug: string;
  name: string;
  region: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  image: string;
};

export async function getWeddingThemes(): Promise<WeddingTheme[]> {
  const themes = await prisma.invitationTheme.findMany({
    where: { isActive: true, deletedAt: null },
    include: { category: { select: { name: true, sortOrder: true } } },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
  });

  return themes.map((theme) => ({
    slug: theme.slug,
    name: theme.name,
    region: theme.category.name,
    description: theme.description ?? "",
    primaryColor: theme.primaryColor,
    accentColor: theme.secondaryColor ?? theme.primaryColor,
    image: theme.previewUrl ?? "/images/wedding-couple.svg",
  }));
}
