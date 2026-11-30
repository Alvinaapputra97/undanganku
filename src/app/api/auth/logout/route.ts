import { destroyAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  await destroyAccountSession();
  return Response.json({ ok: true });
}
