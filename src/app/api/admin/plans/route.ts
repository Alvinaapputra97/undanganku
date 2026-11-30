import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullable(),
  guestLimit: z.number().int().min(1).max(100_000),
  interval: z.enum(["MONTH", "YEAR"]),
  price: z.number().int().min(0).max(1_000_000_000),
  isActive: z.boolean(),
});

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  if (!(await getAdminSession())) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data paket tidak valid." }, { status: 400 });
  }

  const parsed = createPlanSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data paket tidak valid." }, { status: 400 });
  }
  if (parsed.data.isActive && parsed.data.price <= 0) {
    return Response.json({ error: "Paket aktif harus memiliki harga lebih dari Rp0." }, { status: 400 });
  }

  const baseSlug = slugify(parsed.data.name);
  if (!baseSlug) {
    return Response.json({ error: "Nama paket harus mengandung huruf atau angka." }, { status: 400 });
  }

  try {
    const plan = await prisma.subscriptionPlan.create({
      data: {
        ...parsed.data,
        description: parsed.data.description || null,
        currency: "IDR",
        slug: `${baseSlug}-${parsed.data.guestLimit}-${parsed.data.interval.toLowerCase()}`,
      },
      select: { id: true, name: true, slug: true },
    });
    return Response.json({ plan }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return Response.json({ error: "Nama paket sudah digunakan. Pilih nama yang berbeda." }, { status: 409 });
    }
    console.error("Could not create subscription plan:", error);
    return Response.json({ error: "Paket baru gagal dibuat." }, { status: 500 });
  }
}
