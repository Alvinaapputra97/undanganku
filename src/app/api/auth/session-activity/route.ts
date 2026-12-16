import { refreshAccountSession } from "@/lib/account-auth";
import { isSameOrigin, refreshAdminSession } from "@/lib/admin-auth";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }

  const [account, admin] = await Promise.all([
    refreshAccountSession(),
    refreshAdminSession(),
  ]);
  return Response.json({ account, admin });
}
