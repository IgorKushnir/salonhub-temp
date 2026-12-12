import { colors } from '@salonhub/tokens';

export default function Home() {
  return (
    <main style={{ padding: 32, fontFamily: 'system-ui', color: colors.foreground }}>
      <h1 style={{ color: colors.primary }}>SalonHub</h1>
      <p>Next.js + Turbopack is running.</p>
    </main>
  );
}
