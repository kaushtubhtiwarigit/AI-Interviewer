import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "./globals.css";
import "./responsive.css";
import AppMotion from "./motion";
import Evo from "./components/Evo";
import { Suspense } from "react";
export const metadata: Metadata = {
  title: "elevateBox",
  description: "Thoughtful interviews, better decisions.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppMotion>{children}<Suspense fallback={null}><Evo /></Suspense></AppMotion>
      </body>
    </html>
  );
}
