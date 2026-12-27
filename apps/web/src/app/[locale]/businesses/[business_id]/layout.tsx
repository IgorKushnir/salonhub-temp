import type { ReactNode } from 'react';
import { BusinessShell } from '@/components/BusinessShell';

export default async function BusinessLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ business_id: string }>;
}) {
  const { business_id } = await params;
  return <BusinessShell business_id={business_id}>{children}</BusinessShell>;
}
