import type { Metadata } from "next";
import { connection } from "next/server";
import { Cormorant_Garamond, DM_Sans } from "next/font/google";
import SessionExpiryRedirect from "@/components/session-expiry-redirect";
import "sweetalert2/dist/sweetalert2.min.css";
import "./globals.css";
import "./adat-themes.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Satu Moment",
  description: "Platform undangan pernikahan digital bergaya Nusantara.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();

  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${dmSans.variable} ${cormorant.variable}`}
    >
      <body>
        {children}
        <SessionExpiryRedirect />
      </body>
    </html>
  );
}
