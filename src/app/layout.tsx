import type { Metadata } from "next";
import Script from "next/script";
import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Painel de vagas ",
  description: "Consulte horários e vagas disponíveis nas turmas do profissionalizante."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        {children}
        <Script
          type="module"
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon='{"token": "eab6037a739945fc8955da1c32a06559"}'
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
