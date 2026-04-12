import React from 'react';
import { useLocalSearchParams } from 'expo-router';

import ResultsView from '@/components/ResultsView';

export default function DetailsPage() {
  const { q } = useLocalSearchParams<{ q: string }>();
  return <ResultsView query={q ?? ''} resultsPath="/details" />;
}
