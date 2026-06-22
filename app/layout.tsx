import type { Metadata } from "next";
import { DM_Mono } from "next/font/google";
import "./globals.css";
import "flag-icons/css/flag-icons.min.css";
import { AuthProvider } from "@/lib/auth";
import { EditionProvider } from "@/lib/edition";

// DM Mono — kept for tabular/numeric contexts (match-scores, standings positions).
// Kelson Sans and Lato are self-hosted via @font-face in globals.css.
const mono = DM_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "International Erasmus Games",
  description: "The official home of the International Erasmus Games — schedule, sports, leaderboard.",
  icons: {
    icon: "/Favicon.png",
    shortcut: "/Favicon.png",
    apple: "/Favicon.png",
  },
  openGraph: {
    title: "International Erasmus Games",
    description: "Live scores, leaderboards and brackets for the IEG.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth" className={mono.variable}>
      <body>
        <AuthProvider>
          <EditionProvider>
            {children}
          </EditionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
