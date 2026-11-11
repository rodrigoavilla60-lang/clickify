import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Clickify", template: "%s · Clickify" },
  description: "Veja quanto cada campanha vendeu de verdade.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Liga o modo privado antes de pintar a tela, para os nomes não aparecerem nem por um instante. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('clickify-privacy')==='on')document.documentElement.dataset.privacy='on';if(localStorage.getItem('clickify-theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}" }} />
      </head>
      <body className={`${plex.variable} antialiased`}>{children}</body>
    </html>
  );
}
