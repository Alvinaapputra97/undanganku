import "dotenv/config";

import { config as loadEnv } from "dotenv";
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/lib/db/schema";

loadEnv({ path: ".env.local", override: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL must be set to seed starter templates.");

type StarterTemplate = {
  id: string;
  name: string;
  category: string;
  description: string;
  preview: string;
  colors: { primary: string; secondary: string };
  layout: string;
  ornament: string;
};

const templates = JSON.parse(
  await readFile(new URL("../src/lib/starter-template-data.json", import.meta.url), "utf8"),
) as StarterTemplate[];
const client = postgres(databaseUrl, { prepare: false });
const db = drizzle(client, { schema });

const genericPreviews = [
  "/images/joglo-cover.svg",
  "/images/minang-cover.svg",
  "/images/tropical-garden.svg",
  "/images/wedding-couple.svg",
];
const legacyThemeTemplates: Record<string, string> = {
  "joglo-royal": "jawa-classic",
  "sunda-garden": "sunda-natural",
  "minang-red-gold": "minang-elegance",
  "bali-tropical": "bali-heritage",
  "bugis-royal": "bugis-royal",
  "nusantara-minimal": "minimalist-elegant",
};

async function main() {
  const templatesById = new Map(templates.map((template) => [template.id, template]));

  for (const template of templates) {
    const category = template.category === "nusantara" ? {
      name: "Starter Nusantara",
      slug: "starter-nusantara",
      description: "Pilihan desain Nusantara dari template starter.",
    } : {
      name: "Starter Modern",
      slug: "starter-modern",
      description: "Pilihan desain modern dari template starter.",
    };

    let [storedCategory] = await db.insert(schema.themeCategories).values(category)
      .onConflictDoNothing({ target: schema.themeCategories.slug })
      .returning({ id: schema.themeCategories.id });
    if (!storedCategory) {
      [storedCategory] = await db.select({ id: schema.themeCategories.id })
        .from(schema.themeCategories).where(eq(schema.themeCategories.slug, category.slug)).limit(1);
    }
    if (!storedCategory) throw new Error(`Could not find starter category ${category.slug}.`);

    const slug = `starter-${template.id}`;
    await db.insert(schema.invitationThemes).values({
      categoryId: storedCategory.id,
      name: template.name,
      slug,
      description: template.description,
      primaryColor: template.colors.primary,
      secondaryColor: template.colors.secondary,
      fontFamily: "Cormorant Garamond",
      isActive: true,
      previewUrl: template.preview,
      config: {
        style: "starter",
        templateId: template.id,
        layout: template.layout,
        ornaments: [template.ornament],
        palette: [template.colors.primary, template.colors.secondary],
      },
    }).onConflictDoNothing({ target: schema.invitationThemes.slug });

    await db.update(schema.invitationThemes).set({ previewUrl: template.preview }).where(and(
      eq(schema.invitationThemes.slug, slug),
      inArray(schema.invitationThemes.previewUrl, genericPreviews),
    ));
  }

  for (const [slug, templateId] of Object.entries(legacyThemeTemplates)) {
    const template = templatesById.get(templateId);
    if (!template) throw new Error(`Missing artwork mapping for legacy theme: ${slug}`);
    await db.update(schema.invitationThemes).set({ previewUrl: template.preview }).where(and(
      eq(schema.invitationThemes.slug, slug),
      inArray(schema.invitationThemes.previewUrl, genericPreviews),
      isNull(schema.invitationThemes.deletedAt),
    ));
  }

  console.log(`Starter templates synced: ${templates.length}; legacy artwork updated when still generic.`);
}

try {
  await main();
} catch (error) {
  console.error("Could not sync starter themes:", error);
  process.exitCode = 1;
} finally {
  await client.end();
}
