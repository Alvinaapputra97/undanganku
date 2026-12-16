import { connection } from "next/server";
import { redirect } from "next/navigation";
import CustomerNavigation from "./customer-navigation";
import { getAccountSession } from "@/lib/account-auth";

export default async function CustomerLayout({ children }: LayoutProps<"/user">) {
  await connection();
  const user = await getAccountSession();
  if (!user) redirect("/login?redirectTo=%2Fuser");

  return (
    <CustomerNavigation userName={user.name} userEmail={user.email}>
      {children}
    </CustomerNavigation>
  );
}
