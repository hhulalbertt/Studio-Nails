import './globals.css';

export const metadata = {
  title: 'Nail Studio – Încearcă unghiile virtual',
  description: 'Încarcă o poză cu mâna ta și descrie unghiile dorite.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ro">
      <body>{children}</body>
    </html>
  );
}
