import type { Metadata } from "next";
import "./globals.css";
import HairMartChatbot from "@/components/HairMartChatbot";
import { ThemeProvider } from "@/components/ThemeProvider";

export const metadata: Metadata = {
  title: "Hair Mart Studio — Unisex Family Salon | Surathkal, Mangalore",
  description: "Hair Mart Studio Unisex Family Salon near Vishal Mart, Surathkal, Mangalore. Professional haircuts, beard sculpting, hair spas, O3+ & Gold facials. Call 0824-4060938 or WhatsApp 8660549348.",
  keywords: "Hair Mart, Unisex Salon Surathkal, Mangalore Salon, Vishal Mart Surathkal, hair spa, botox, O3+ facial, men haircut, women salon",
  openGraph: {
    title: "Hair Mart Studio — Unisex Family Salon | Surathkal",
    description: "Professional hair care, facial treatments, and grooming services at Hair Mart Unisex Salon, Surathkal, Mangalore.",
    type: "website",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('hairmart_theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);var m=document.querySelector('meta[name="theme-color"]');if(m){m.setAttribute('content',t==='light'?'#F4F6F9':'#080A0D');}}else{document.documentElement.setAttribute('data-theme','dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#080A0D" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>
          {children}
          <HairMartChatbot />
        </ThemeProvider>
      </body>
    </html>
  );
}
