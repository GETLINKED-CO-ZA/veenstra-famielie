import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "The Veenstra Family | Our Living Family Archive",
  description: "Discover our roots, meet our family, and preserve the stories that connect us.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}