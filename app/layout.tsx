import type { Metadata } from "next";
import "./globals.css";
import LanguageProvider from "@/components/LanguageProvider";
export const metadata: Metadata = {
  title: "The Veenstra Family | Our Family",
  description: "A family space to find our people, explore our roots, and keep our stories connected.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><LanguageProvider>{children}</LanguageProvider></body></html>;
}
