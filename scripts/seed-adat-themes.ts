import "dotenv/config";

import { config as loadEnv } from "dotenv";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/lib/db/schema";
import { adatThemePresets, getAdatThemeName } from "../src/lib/adat-theme-presets";

loadEnv({ path: ".env.local", override: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL must be set to seed adat themes.");

const client = postgres(databaseUrl, { prepare: false });
const db = drizzle(client, { schema });

async function main() {
  const [category] = await db.insert(schema.themeCategories).values({
    name: "Adat Nusantara",
    slug: "adat-nusantara",
    description: "Tema undangan yang terinspirasi dari ragam adat Nusantara.",
    sortOrder: 20,
  }).onConflictDoUpdate({
    target: schema.themeCategories.slug,
    set: {
      name: "Adat Nusantara",
      description: "Tema undangan yang terinspirasi dari ragam adat Nusantara.",
      sortOrder: 20,
    },
  }).returning({ id: schema.themeCategories.id });

  if (!category) throw new Error("Could not create or find the Adat Nusantara theme category.");

  for (const preset of adatThemePresets) {
    const name = getAdatThemeName(preset.key);
    const slug = `adat-${preset.key}`;
    const previewUrl = `/images/cover-adat/cover-${preset.key}.png`;
    await db.insert(schema.invitationThemes).values({
      categoryId: category.id,
      name,
      slug,
      description: preset.description,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      fontFamily: preset.fontFamily,
      isActive: true,
      previewUrl,
      config: {
        style: "adat",
        adatKey: preset.key,
        palette: [preset.primaryColor, preset.secondaryColor],
      },
    }).onConflictDoUpdate({
      target: schema.invitationThemes.slug,
      set: {
        categoryId: category.id,
        name,
        description: preset.description,
        primaryColor: preset.primaryColor,
        secondaryColor: preset.secondaryColor,
        fontFamily: preset.fontFamily,
        previewUrl,
        config: {
          style: "adat",
          adatKey: preset.key,
          palette: [preset.primaryColor, preset.secondaryColor],
        },
      },
    });
  }

  const storedThemes = await db.select({ slug: schema.invitationThemes.slug })
    .from(schema.invitationThemes)
    .where(eq(schema.invitationThemes.categoryId, category.id));
  console.log(`Adat themes synced: ${adatThemePresets.length}; category themes: ${storedThemes.length}.`);
}

void main()
  .catch((error: unknown) => {
    console.error("Could not sync adat themes:", error);
    process.exitCode = 1;
  })
  .finally(() => client.end());
