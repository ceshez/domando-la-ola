import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'Domando la Ola · Playa Hermosa',
  description: 'Surfea, decide y guarda tu mejor ola. Un arcade recreativo en Stellar Testnet, desde Costa Rica.',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
