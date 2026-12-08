import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Sans, Inter, Source_Serif_4 } from "next/font/google";
import { MotionConfig } from "framer-motion";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";

const display = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const body = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Consultorio Marina Velázquez",
  description: "Agenda y expedientes del consultorio de psicología de Marina Velázquez Tristán",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <body className={`${display.variable} ${body.variable} ${fraunces.variable} ${inter.variable} bg-paper font-body text-ink`}>
        <MotionConfig reducedMotion="user">
          <ToastProvider>{children}</ToastProvider>
        </MotionConfig>
      </body>
    </html>
  );
}
