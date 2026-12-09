import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

import ResultsView from '@/components/ResultsView';
import { useDictionaryParam, wordParams } from '@/data/selected-dictionary';
import { useWideLayout } from '@/hooks/use-wide-layout';

export default function DetailsPage() {
  const { q, d } = useLocalSearchParams<{ q: string; d?: string }>();
  const dictionary = useDictionaryParam(d, !!q);
  const wide = useWideLayout();
  // Desktop web shows words in the Search tab's results + article view, beside the sidebar.
  if (wide && q) return <Redirect href={{ pathname: '/search', params: wordParams(q, dictionary) }} />;
  return <ResultsView key={`${dictionary}:${q}`} query={q ?? ''} resultsPath="/details" dictionary={dictionary} />;
}
