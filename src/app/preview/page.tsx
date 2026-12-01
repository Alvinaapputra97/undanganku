import { Suspense } from "react";
import { connection } from "next/server";
import { getWeddingThemes } from "@/lib/themes";
import { getAdminSession } from "@/lib/admin-auth";
import InvitationPreview from "./invitation-preview";

async function PreviewWithThemes() {
  await connection();
  const themes = await getWeddingThemes(Boolean(await getAdminSession()));
  return <InvitationPreview themes={themes} />;
}

export default function PreviewPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">
          Menyiapkan preview undangan...
        </main>
      }
    >
      <PreviewWithThemes />
    </Suspense>
  );
}
