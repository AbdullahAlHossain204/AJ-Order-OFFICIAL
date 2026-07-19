import type { Metadata } from "next";
import { Providers } from "@/components/providers";
import { Toaster } from "react-hot-toast";
import "./globals.css";
export const metadata: Metadata = {
  title: "AJ Order AI",
  description: "Manage orders from Messenger, WhatsApp, Instagram, TikTok and your website — all in one dashboard.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        {/* React Hot Toast Notifications */}
        <Toaster position="top-right" reverseOrder={false} />
        
        {/* App Providers */}
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}