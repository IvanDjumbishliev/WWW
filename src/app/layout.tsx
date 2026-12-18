import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pressure Party',
  description: 'High-voltage multiplayer hot-potato trivia. Pass the core with exact unused answers before the hidden fuse blows.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  interactiveWidget: 'resizes-content',
  themeColor: '#080a0f',
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh antialiased selection:bg-[#ff7a1a]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
