import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

import ResultsView from '@/components/ResultsView';
import { useWideLayout } from '@/hooks/use-wide-layout';

export default function DetailsPage() {
  const { q } = useLocalSearchParams<{ q: string }>();
  const wide = useWideLayout();
  // Desktop web shows words in the Search tab's results + article view, beside the sidebar.
  if (wide && q) return <Redirect href={{ pathname: '/search', params: { q } }} />;
  return <ResultsView query={q ?? ''} resultsPath="/details" />;
}
