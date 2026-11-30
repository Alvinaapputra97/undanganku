import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const planSchema = z.object({
  price: z.number().int().min(0).max(1_000_000_000),
  isActive: z.boolean(),
  discountType: z.enum(["PERCENT", "FIXED"]).nullable(),
  discountValue: z.number().int().min(1).max(1_000_000_000).nullable(),
  discountStartsAt: z.string().datetime().nullable(),
  discountEndsAt: z.string().datetime().nullable(),
}).superRefine((plan, context) => {
  if ((plan.discountType === null) !== (plan.discountValue === null)) {
    context.addIssue({ code: "custom", message: "Tipe dan nilai diskon harus diisi bersama atau dikosongkan bersama." });
  }
  if (plan.discountType === "PERCENT" && plan.discountValue !== null && plan.discountValue > 99) {
    context.addIssue({ code: "custom", message: "Diskon persentase maksimal 99% agar harga tetap di atas Rp0." });
  }
  if (plan.discountType === "FIXED" && plan.discountValue !== null && plan.discountValue >= plan.price) {
    context.addIssue({ code: "custom", message: "Diskon nominal harus lebih kecil daripada harga paket." });
  }
  if (plan.discountStartsAt && plan.discountEndsAt && new Date(plan.discountEndsAt) <= new Date(plan.discountStartsAt)) {
    context.addIssue({ code: "custom", message: "Waktu akhir diskon harus setelah waktu mulai." });
  }
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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
    return Response.json({ error: "Data plan tidak valid." }, { status: 400 });
  }
  const parsed = planSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data plan tidak valid." }, { status: 400 });
  }
  if ((parsed.data.isActive && parsed.data.price <= 0) || (parsed.data.discountType !== null && parsed.data.discountValue === null)) {
    return Response.json({ error: "Plan aktif harus memiliki harga lebih dari Rp0 dan konfigurasi diskon yang valid." }, { status: 400 });
  }

  const { id } = await params;
  try {
    const plan = await prisma.subscriptionPlan.update({
      where: { id },
      data: {
        ...parsed.data,
        discountStartsAt: parsed.data.discountStartsAt ? new Date(parsed.data.discountStartsAt) : null,
        discountEndsAt: parsed.data.discountEndsAt ? new Date(parsed.data.discountEndsAt) : null,
      },
      select: { id: true, price: true, isActive: true, discountType: true, discountValue: true },
    });
    return Response.json({ plan });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return Response.json({ error: "Plan tidak ditemukan." }, { status: 404 });
    }
    console.error("Could not update subscription plan:", error);
    return Response.json({ error: "Plan gagal diperbarui." }, { status: 500 });
  }
}
