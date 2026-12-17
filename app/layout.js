import './globals.css';

export const metadata = {
  title: 'HL Studio – Bun Bun si ieftin',
  description: 'Încarcă o poză cu mâna ta și descrie unghiile dorite. by hhul.albertt',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ro">
      <body>{children}</body>
    </html>
  );
}
