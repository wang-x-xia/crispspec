import { useMemo, useState } from 'react';
import * as Checkbox from '@radix-ui/react-checkbox';
import * as Select from '@radix-ui/react-select';
import * as Switch from '@radix-ui/react-switch';
import { CheckIcon, ChevronDownIcon } from '@radix-ui/react-icons';
import clsx from 'clsx';

import { artifacts, content, domains, edges, relationTypes } from '../data';
import { buildGraph, type LayoutMode } from '../graph/layout';
import { ArtifactPanel } from './ArtifactPanel';
import { GraphCanvas } from './GraphCanvas';

/** The three ways the graph can be arranged. */
const LAYOUTS: { value: LayoutMode; label: string }[] = [
  { value: 'force', label: '力导向' },
  { value: 'domain', label: '按域聚类' },
  { value: 'radial', label: '同心圆' },
];

/** The schema view: every artifact type and every relation between them. */
export function GraphView({ query }: { query: string }) {
  const model = useMemo(() => buildGraph(artifacts, edges), []);

  const [layout, setLayout] = useState<LayoutMode>('force');
  const [showLabels, setShowLabels] = useState(true);
  const [dimMode, setDimMode] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visibleDomains, setVisibleDomains] = useState(() => new Set(domains.map((domain) => domain.key)));
  const [visibleRelations, setVisibleRelations] = useState(
    () => new Set(relationTypes.map((relation) => relation.name)),
  );

  const relationUsage = useMemo(() => {
    const usage = new Map<string, number>();
    for (const edge of content.edges) {
      usage.set(edge.relation, (usage.get(edge.relation) ?? 0) + 1);
    }
    return usage;
  }, []);

  const selected = selectedId ? (artifacts.find((artifact) => artifact.id === selectedId) ?? null) : null;

  const toggleDomain = (key: string) => {
    setVisibleDomains((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleRelation = (name: string) => {
    setVisibleRelations((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const reset = () => {
    setVisibleDomains(new Set(domains.map((domain) => domain.key)));
    setVisibleRelations(new Set(relationTypes.map((relation) => relation.name)));
    setSelectedId(null);
  };

  const visibleNodes = model.nodes.filter((node) => visibleDomains.has(node.domain)).length;
  const visibleEdges = model.edges.filter(
    (edge) =>
      visibleRelations.has(edge.relation) &&
      visibleDomains.has(edge.source.domain) &&
      visibleDomains.has(edge.target.domain),
  ).length;

  return (
    <div className="workspace">
      <aside className="sidebar">
        <section className="panel">
          <h2>
            域 <span className="count">{visibleDomains.size} / {domains.length}</span>
          </h2>
          <ul className="filter-list">
            {domains.map((domain) => {
              const count = model.nodes.filter((node) => node.domain === domain.key).length;
              if (count === 0) return null;
              const on = visibleDomains.has(domain.key);
              return (
                <li key={domain.key}>
                  <label className={clsx('filter-row', !on && 'off')}>
                    <Checkbox.Root
                      className="checkbox"
                      checked={on}
                      onCheckedChange={() => toggleDomain(domain.key)}
                    >
                      <Checkbox.Indicator className="checkbox-indicator">
                        <CheckIcon />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    <span className="swatch" style={{ background: domain.color }} />
                    <span className="label">{domain.label}</span>
                    <span className="num">{count}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel">
          <h2>
            关系类型 <span className="count">{visibleRelations.size} / {relationTypes.length}</span>
          </h2>
          <ul className="filter-list">
            {relationTypes.map((relation) => {
              const on = visibleRelations.has(relation.name);
              return (
                <li key={relation.name}>
                  <label className={clsx('filter-row', !on && 'off')}>
                    <Checkbox.Root
                      className="checkbox"
                      checked={on}
                      onCheckedChange={() => toggleRelation(relation.name)}
                    >
                      <Checkbox.Indicator className="checkbox-indicator">
                        <CheckIcon />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    <span className="label">{relation.name}</span>
                    <span className="num">{relationUsage.get(relation.name) ?? relation.count}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel">
          <h2>布局</h2>
          <div className="control">
            <label className="control-label" id="layout-label">
              算法
            </label>
            <Select.Root value={layout} onValueChange={(value) => setLayout(value as LayoutMode)}>
              <Select.Trigger className="select-trigger" aria-labelledby="layout-label">
                <Select.Value />
                <Select.Icon className="select-icon">
                  <ChevronDownIcon />
                </Select.Icon>
              </Select.Trigger>
              <Select.Portal>
                <Select.Content className="select-content" sideOffset={4}>
                  <Select.Viewport className="select-viewport">
                    {LAYOUTS.map((item) => (
                      <Select.Item key={item.value} value={item.value} className="select-item">
                        <Select.ItemText>{item.label}</Select.ItemText>
                        <Select.ItemIndicator className="select-item-indicator">
                          <CheckIcon />
                        </Select.ItemIndicator>
                      </Select.Item>
                    ))}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </div>
          <div className="control">
            <label className="control-label" id="labels-label">
              显示关系标签
            </label>
            <Switch.Root
              className="switch"
              checked={showLabels}
              onCheckedChange={setShowLabels}
              aria-labelledby="labels-label"
            >
              <Switch.Thumb className="switch-thumb" />
            </Switch.Root>
          </div>
          <div className="control">
            <label className="control-label" id="dim-label">
              聚焦模式（弱化无关）
            </label>
            <Switch.Root
              className="switch"
              checked={dimMode}
              onCheckedChange={setDimMode}
              aria-labelledby="dim-label"
            >
              <Switch.Thumb className="switch-thumb" />
            </Switch.Root>
          </div>
          <button type="button" className="btn" onClick={reset}>
            重置筛选与视图
          </button>
        </section>
      </aside>

      <section className="canvas">
        <GraphCanvas
          model={model}
          layout={layout}
          showLabels={showLabels}
          dimMode={dimMode}
          query={query}
          selectedId={selectedId}
          visibleDomains={visibleDomains}
          visibleRelations={visibleRelations}
          onSelectNode={setSelectedId}
        />
        <div className="overlay stats">
          <span>
            节点 <b>{visibleNodes}</b> / {model.nodes.length}
          </span>
          <span>
            关系 <b>{visibleEdges}</b> / {model.edges.length}
          </span>
          <span>
            关系类型 <b>{visibleRelations.size}</b>
          </span>
        </div>
        <div className="overlay hint">拖拽节点 · 滚轮缩放 · 单击查看详情 · 双击聚焦 · F 适应视图</div>
      </section>

      <aside className="detail">
        <ArtifactPanel artifact={selected} onSelect={setSelectedId} />
      </aside>
    </div>
  );
}
