import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AdminNav from "../admin-nav";
import PlanManager from "./plan-manager";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

async function PlansContent() {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");
  const plans = await prisma.subscriptionPlan.findMany({
    orderBy: [{ guestLimit: "asc" }, { interval: "asc" }],
  });
  return <><AdminNav /><PlanManager plans={plans} /></>;
}

export default function AdminPlansPage() {
  return <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat master plan...</p>}><PlansContent /></Suspense>;
}
