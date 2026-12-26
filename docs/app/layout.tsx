import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'changelog-bot docs',
  description: 'Documentation for changelog-bot.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang='en' suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try { const saved = localStorage.getItem("theme"); const preferred = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; document.documentElement.dataset.theme = saved || preferred; } catch {}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
