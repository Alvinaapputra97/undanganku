import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const activeSchema = z.object({ isActive: z.boolean() });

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
    return Response.json({ error: "Data tema tidak valid." }, { status: 400 });
  }
  const parsed = activeSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Status tema tidak valid." }, { status: 400 });
  }

  const { id } = await params;
  try {
    await prisma.invitationTheme.update({
      where: { id },
      data: { isActive: parsed.data.isActive },
    });
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return Response.json({ error: "Tema tidak ditemukan." }, { status: 404 });
    }
    console.error("Could not update theme:", error);
    return Response.json({ error: "Status tema gagal diperbarui." }, { status: 500 });
  }
}
