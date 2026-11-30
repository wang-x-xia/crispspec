import { useState } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';

import { ArtifactIndex } from './components/ArtifactIndex';
import { ArtifactPage } from './components/ArtifactPage';
import { DocPage } from './components/DocPage';
import { DocsIndex } from './components/DocsIndex';
import { DomainView } from './components/DomainView';
import { GraphView } from './components/GraphView';
import { MainlineView } from './components/MainlineView';
import { Overview } from './components/Overview';
import { TopBar } from './components/TopBar';
import { useRoute } from './router';
import { ThemeProvider } from './theme-provider';

/** The application shell. */
export function App() {
  return (
    <Tooltip.Provider delayDuration={300} skipDelayDuration={200}>
      <ThemeProvider>
        <Shell />
      </ThemeProvider>
    </Tooltip.Provider>
  );
}

function Shell() {
  const route = useRoute();
  const [query, setQuery] = useState('');

  const isCanvas = route.name === 'graph' || route.name === 'domains' || route.name === 'mainline';

  return (
    <div className="app">
      <TopBar route={route} query={query} onQuery={setQuery} />
      <main className={isCanvas ? 'main canvas-mode' : 'main page-mode'}>
        {route.name === 'overview' && <Overview />}
        {route.name === 'graph' && <GraphView query={query} />}
        {route.name === 'domains' && <DomainView query={query} />}
        {route.name === 'mainline' && <MainlineView query={query} />}
        {route.name === 'artifacts' && <ArtifactIndex query={query} />}
        {route.name === 'artifact' && <ArtifactPage type={route.type} />}
        {route.name === 'docs' && <DocsIndex query={query} />}
        {route.name === 'doc' && <DocPage id={route.id} anchor={route.anchor} />}
      </main>
    </div>
  );
}
