import { ResultsPage, resultsMetadata } from '@/components/ResultsPage';

// Created at the first visit, then at most five minutes old.
export const revalidate = 300;
export const generateStaticParams = () => [];

export const generateMetadata = ({ params }: PageProps<'/[locale]/[city]/salons/[category]'>) =>
  resultsMetadata(params);

export default function Page({ params }: PageProps<'/[locale]/[city]/salons/[category]'>) {
  return <ResultsPage params={params} />;
}
