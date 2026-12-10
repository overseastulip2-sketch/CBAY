import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';
import { Header } from '@/components/header';
export const metadata: Metadata = { title: 'CBAY — A world of good finds', description: 'Shop independent sellers around the world on CBAY.', manifest: '/manifest.webmanifest', applicationName: 'CBAY', appleWebApp: { capable: true, title: 'CBAY', statusBarStyle: 'default' }, icons: { icon: '/icon.svg', apple: '/icon.svg' } };
export const viewport: Viewport = { themeColor: '#0b1f3a', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body><Header />{children}<footer className="footer"><div className="container footer-inner"><Link className="brand" href="/">CBAY</Link><p>Good finds. Independent sellers. A world of choice.</p><span>© {new Date().getFullYear()} CBAY</span></div></footer></body></html>; }
