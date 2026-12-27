import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Barlow, Overpass_Mono } from "next/font/google";
import { AccessibilityProvider } from "@/components/AccessibilityProvider";
import { VoiceAssistantProvider } from "@/components/VoiceAssistantProvider";
import "./globals.css";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow",
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
  display: "swap",
});

const overpassMono = Overpass_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-overpass-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RehabBridge — Free Movement Screening",
  description:
    "Open-source smartphone physical rehabilitation and fall-prevention screening grounded in NIH, AAOS, and NHS clinical guidance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${barlow.variable} ${atkinson.variable} ${overpassMono.variable}`}
    >
      <body>
        <AccessibilityProvider>
          <VoiceAssistantProvider>{children}</VoiceAssistantProvider>
        </AccessibilityProvider>
      </body>
    </html>
  );
}
