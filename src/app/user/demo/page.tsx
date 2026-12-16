import Image from "next/image";
import Link from "next/link";
import { asc, and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { invitationThemes } from "@/lib/db/schema";

type DemoTheme = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  previewUrl: string | null;
  category: { name: string };
};

function ThemeGrid({ items }: { items: DemoTheme[] }) {
  if (!items.length) {
    return <p className="rounded-2xl border border-dashed border-[#d7cbb7] bg-white p-5 text-sm text-[#756e63]">Belum ada tema di kategori ini.</p>;
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((theme) => (
        <article key={theme.id} className="overflow-hidden rounded-3xl border border-[#e5dccd] bg-white">
          <div className="relative aspect-[4/3] bg-gradient-to-br from-[#f3e8e1] via-[#f8f4ec] to-[#e9dfd0]">
            {theme.previewUrl && (
              <Image
                src={theme.previewUrl}
                alt={`Preview tema ${theme.name}`}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                unoptimized
                className="object-cover"
              />
            )}
            <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#514940]">
              {theme.category.name}
            </span>
          </div>
          <div className="p-5">
            <h3 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">{theme.name}</h3>
            {theme.description && <p className="mt-1 line-clamp-2 text-sm leading-6 text-[#756e63]">{theme.description}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {(["ORIGINAL", "PREMIUM"] as const).map((version) => (
                <Link
                  key={version}
                  href={`/preview?tema=${encodeURIComponent(theme.slug)}&versi=${version}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex rounded-full px-4 py-2.5 text-sm font-semibold ${
                    version === "PREMIUM"
                      ? "border border-[#dfbd63] bg-[#fff4cc] text-[#785b13] hover:bg-[#ffedaa]"
                      : "bg-[#9b4e3f] text-white hover:bg-[#824033]"
                  }`}
                >
                  Demo {version === "PREMIUM" ? "Premium" : "Original"}
                </Link>
              ))}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export default async function CustomerDemoPage() {
  const themes = await db.query.invitationThemes.findMany({
    where: and(eq(invitationThemes.isActive, true), isNull(invitationThemes.deletedAt)),
    columns: { id: true, name: true, slug: true, description: true, previewUrl: true },
    with: { category: { columns: { name: true } } },
    orderBy: [asc(invitationThemes.name)],
  });
  const adatThemes = themes.filter((theme) =>
    theme.category.name.toLocaleLowerCase("id-ID").includes("adat") || theme.slug.startsWith("adat-"),
  );
  const modernThemes = themes.filter((theme) => !adatThemes.includes(theme));

  return (
    <div>
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9b4e3f]">Inspirasi undangan</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Lihat Demo</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#756e63]">Jelajahi setiap tema dalam versi Original maupun Premium sebelum memilih desain untuk undanganmu.</p>
      </header>
      <section>
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#9b4e3f]">Warisan nusantara</p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Tema adat</h2>
        </div>
        <ThemeGrid items={adatThemes} />
      </section>
      <section className="mt-9">
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#9b4e3f]">Gaya personal</p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Tema kekinian</h2>
        </div>
        <ThemeGrid items={modernThemes} />
      </section>
    </div>
  );
}
