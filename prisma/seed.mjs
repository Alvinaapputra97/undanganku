import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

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
    const category = await prisma.themeCategory.upsert({
      where: { slug: themeData.category.slug },
      update: {
        name: themeData.category.name,
        description: themeData.category.description,
      },
      create: themeData.category,
    });

    await prisma.invitationTheme.upsert({
      where: { slug: themeData.slug },
      update: {
        name: themeData.name,
        description: themeData.description,
        primaryColor: themeData.primaryColor,
        secondaryColor: themeData.secondaryColor,
        fontFamily: themeData.fontFamily,
        previewUrl: themeData.previewUrl,
        config: themeData.config,
        categoryId: category.id,
        isActive: true,
      },
      create: {
        name: themeData.name,
        slug: themeData.slug,
        description: themeData.description,
        primaryColor: themeData.primaryColor,
        secondaryColor: themeData.secondaryColor,
        fontFamily: themeData.fontFamily,
        previewUrl: themeData.previewUrl,
        config: themeData.config,
        categoryId: category.id,
      },
    });
  }

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { slug: plan.slug },
      update: {
        guestLimit: plan.guestLimit,
        interval: plan.interval,
      },
      create: plan,
    });
  }
}

main()
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
