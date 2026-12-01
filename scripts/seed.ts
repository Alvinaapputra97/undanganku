import "dotenv/config";

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/lib/db/schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL must be set to seed the database.");

const client = postgres(databaseUrl, { prepare: false });
const db = drizzle(client, { schema });

const themes = [
  {
    category: { name: "Jawa", slug: "jawa", description: "Tema pernikahan dari tradisi Jawa." },
    name: "Joglo Royal",
    slug: "joglo-royal",
    description: "Palet hangat dan ornamen terinspirasi arsitektur Joglo.",
    primaryColor: "#754638",
    secondaryColor: "#c5a36b",
    fontFamily: "Cormorant Garamond",
    previewUrl: "/images/joglo-cover.svg",
    config: { style: "royal", ornaments: ["joglo"], palette: ["#754638", "#c5a36b"] },
  },
  {
    category: { name: "Sunda", slug: "sunda", description: "Tema pernikahan dari tradisi Sunda." },
    name: "Sunda Garden",
    slug: "sunda-garden",
    description: "Nuansa taman yang lembut dengan warna alami.",
    primaryColor: "#687b5b",
    secondaryColor: "#e7d8bd",
    fontFamily: "Cormorant Garamond",
    previewUrl: "/images/tropical-garden.svg",
    config: { style: "garden", ornaments: ["floral"], palette: ["#687b5b", "#e7d8bd"] },
  },
  {
    category: { name: "Minangkabau", slug: "minangkabau", description: "Tema pernikahan dari tradisi Minangkabau." },
    name: "Minang Red Gold",
    slug: "minang-red-gold",
    description: "Warna merah dan emas dengan inspirasi Rumah Gadang.",
    primaryColor: "#963f35",
    secondaryColor: "#d0a45f",
    fontFamily: "Cormorant Garamond",
    previewUrl: "/images/minang-cover.svg",
    config: { style: "traditional", ornaments: ["rumah-gadang"], palette: ["#963f35", "#d0a45f"] },
  },
  {
    category: { name: "Bali", slug: "bali", description: "Tema pernikahan dari tradisi Bali." },
    name: "Bali Tropical",
    slug: "bali-tropical",
    description: "Warna tropis dan inspirasi taman Bali.",
    primaryColor: "#52765d",
    secondaryColor: "#d5b579",
    fontFamily: "Cormorant Garamond",
    previewUrl: "/images/tropical-garden.svg",
    config: { style: "tropical", ornaments: ["balinese-garden"], palette: ["#52765d", "#d5b579"] },
  },
  {
    category: { name: "Bugis", slug: "bugis", description: "Tema pernikahan dari tradisi Bugis." },
    name: "Bugis Royal",
    slug: "bugis-royal",
    description: "Palet elegan dengan sentuhan emas yang berkarakter.",
    primaryColor: "#73513b",
    secondaryColor: "#c6a05d",
    fontFamily: "Cormorant Garamond",
    previewUrl: "/images/wedding-couple.svg",
    config: { style: "royal", ornaments: ["bugis"], palette: ["#73513b", "#c6a05d"] },
  },
  {
    category: { name: "Nusantara Modern", slug: "nusantara-modern", description: "Tema modern terinspirasi ragam budaya Indonesia." },
    name: "Nusantara Minimal",
    slug: "nusantara-minimal",
    description: "Tata letak minimal dengan aksen warna tanah.",
    primaryColor: "#9b4e3f",
    secondaryColor: "#b49a66",
    fontFamily: "DM Sans",
    previewUrl: "/images/wedding-couple.svg",
    config: { style: "minimal", ornaments: [], palette: ["#9b4e3f", "#b49a66"] },
  },
];

const plans = [100, 200, 500].flatMap((guestLimit) =>
  [
    { interval: "MONTH", periodName: "Bulanan" },
    { interval: "YEAR", periodName: "Tahunan" },
  ].map(({ interval, periodName }) => ({
    name: `${guestLimit} Tamu - ${periodName}`,
    slug: `${guestLimit}-tamu-${interval.toLowerCase()}`,
    description: `Paket ${guestLimit} tamu personal, periode ${periodName.toLowerCase()}.`,
    price: 0,
    currency: "IDR",
    interval,
    guestLimit,
    isActive: false,
  })),
);

async function main() {
  for (const themeData of themes) {
    const [category] = await db.insert(schema.themeCategories).values(themeData.category)
      .onConflictDoUpdate({
        target: schema.themeCategories.slug,
        set: {
          name: themeData.category.name,
          description: themeData.category.description,
        },
      })
      .returning({ id: schema.themeCategories.id });
    if (!category) throw new Error(`Could not save theme category ${themeData.category.slug}.`);

    await db.insert(schema.invitationThemes).values({
      categoryId: category.id,
      name: themeData.name,
      slug: themeData.slug,
      description: themeData.description,
      primaryColor: themeData.primaryColor,
      secondaryColor: themeData.secondaryColor,
      fontFamily: themeData.fontFamily,
      previewUrl: themeData.previewUrl,
      config: themeData.config,
    }).onConflictDoUpdate({
      target: schema.invitationThemes.slug,
      set: {
        categoryId: category.id,
        name: themeData.name,
        description: themeData.description,
        primaryColor: themeData.primaryColor,
        secondaryColor: themeData.secondaryColor,
        fontFamily: themeData.fontFamily,
        previewUrl: themeData.previewUrl,
        config: themeData.config,
        isActive: true,
      },
    });
  }

  for (const plan of plans) {
    await db.insert(schema.subscriptionPlans).values(plan).onConflictDoUpdate({
      target: schema.subscriptionPlans.slug,
      set: { guestLimit: plan.guestLimit, interval: plan.interval },
    });
  }
}

try {
  await main();
} catch (error) {
  console.error("Database seed failed:", error);
  process.exitCode = 1;
} finally {
  await client.end();
}
