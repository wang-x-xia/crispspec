import { CubeIcon, MagnifyingGlassIcon, MoonIcon, SunIcon } from '@radix-ui/react-icons';
import * as Tabs from '@radix-ui/react-tabs';
import * as Tooltip from '@radix-ui/react-tooltip';

import { stats } from '../data';
import { ROUTES, activePath, pathToHash, type Route } from '../router';
import { useTheme } from '../theme';

interface TopBarProps {
  route: Route;
  query: string;
  onQuery: (value: string) => void;
}

/** The header of the application. */
export function TopBar({ route, query, onQuery }: TopBarProps) {
  const { theme, toggle } = useTheme();
  const active = activePath(route);

  return (
    <header className="topbar">
      <a className="brand" href="#/">
        <span className="logo">
          <CubeIcon />
        </span>
        <span className="brand-text">
          <strong>CrispSpec</strong>
          <span className="subtitle">
            {stats.artifacts} 种制品 · {stats.edges} 条关系 · {stats.phases} 个主线阶段 · {stats.docs} 篇文档
          </span>
        </span>
      </a>

      <Tabs.Root asChild value={active} onValueChange={(value) => navigateTo(value)}>
        <nav className="views" aria-label="视图">
          <Tabs.List className="views-list">
            {ROUTES.map((item) => {
              const path = item.path || 'overview';
              return (
                <Tabs.Trigger key={path} className="view-tab" value={path} asChild>
                  <a href={pathToHash(item.path)}>{item.label}</a>
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>
        </nav>
      </Tabs.Root>

      <div className="tools">
        <div className="search-wrap">
          <MagnifyingGlassIcon className="search-icon" />
          <input
            id="search"
            type="search"
            placeholder="搜索制品 / 文档 / 关系…"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <button type="button" className="icon-btn" onClick={toggle} aria-label="切换明暗主题">
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content className="tooltip" sideOffset={6}>
              {theme === 'dark' ? '切到浅色主题' : '切到深色主题'}
              <Tooltip.Arrow className="tooltip-arrow" />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </div>
    </header>
  );
}

/** Jump to one of the top-level views. */
function navigateTo(path: string): void {
  window.location.hash = pathToHash(path === 'overview' ? '' : path);
}
