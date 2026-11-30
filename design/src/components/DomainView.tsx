import { useMemo, useState } from 'react';
import * as Checkbox from '@radix-ui/react-checkbox';
import * as Tabs from '@radix-ui/react-tabs';
import { CheckIcon } from '@radix-ui/react-icons';
import clsx from 'clsx';

import { artifactsByDomain, crossDomainRelations, domainByKey, domains } from '../data';
import { buildDomainGraph } from '../graph/domain-layout';
import { DomainCanvas } from './DomainCanvas';
import { DomainPanel } from './DomainPanel';

/**
 * The domain view.
 *
 * The schema view answers "which artifact relates to which"; this one
 * answers the same question one level up — which domain relates to
 * which, and by which relation.
 */
export function DomainView({ query }: { query: string }) {
  const model = useMemo(
    () => buildDomainGraph(domains, crossDomainRelations, artifactsByDomain),
    [],
  );

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [visibleRelations, setVisibleRelations] = useState(
    () => new Set(crossDomainRelations.map((relation) => relation.relation)),
  );

  const relationUsage = useMemo(() => {
    const usage = new Map<string, number>();
    for (const relation of crossDomainRelations) {
      usage.set(relation.relation, (usage.get(relation.relation) ?? 0) + relation.count);
    }
    return usage;
  }, []);

  const selected = selectedKey ? (domainByKey.get(selectedKey) ?? null) : null;

  const toggleRelation = (name: string) => {
    setVisibleRelations((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const reset = () => {
    setVisibleRelations(new Set(crossDomainRelations.map((relation) => relation.relation)));
    setSelectedKey(null);
  };

  const visibleEdges = model.edges.filter((edge) => visibleRelations.has(edge.relation)).length;

  return (
    <div className="workspace">
      <aside className="sidebar">
        <section className="panel">
          <h2>
            域 <span className="count">{domains.length}</span>
          </h2>
          <ul className="phase-list">
            {domains.map((domain) => {
              const count = artifactsByDomain.get(domain.key)?.length ?? 0;
              const on = selectedKey === domain.key;
              return (
                <li key={domain.key}>
                  <button
                    type="button"
                    className={clsx('phase-row', on && 'active')}
                    onClick={() => setSelectedKey(domain.key)}
                  >
                    <span className="swatch" style={{ background: domain.color }} />
                    <span className="label">{domain.label}</span>
                    <span className="num">{count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel">
          <h2>
            关系类型{' '}
            <span className="count">
              {visibleRelations.size} / {relationUsage.size}
            </span>
          </h2>
          <ul className="filter-list">
            {[...relationUsage.entries()].map(([name, count]) => {
              const on = visibleRelations.has(name);
              return (
                <li key={name}>
                  <label className={clsx('filter-row', !on && 'off')}>
                    <Checkbox.Root
                      className="checkbox"
                      checked={on}
                      onCheckedChange={() => toggleRelation(name)}
                    >
                      <Checkbox.Indicator className="checkbox-indicator">
                        <CheckIcon />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    <span className="label">{name}</span>
                    <span className="num">{count}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel">
          <h2>说明</h2>
          <p className="note">
            域是"关注点"的横向切分。这张图上的每一条边，都是制品级的关系边
            按两端所属的域聚合出来的——边上的关系名是原来的关系名，
            边的粗细来自它牵出的制品级边数。
          </p>
          <p className="note">
            域内的关系（两端在同一个域里）不画进图里，
            它们在右侧的详情面板里。
          </p>
          <button type="button" className="btn" onClick={reset}>
            重置筛选与视图
          </button>
        </section>
      </aside>

      <section className="canvas">
        <Tabs.Root defaultValue="graph" className="canvas-tabs">
          <Tabs.List className="canvas-tabs-list" aria-label="域关系视图">
            <Tabs.Trigger value="graph" className="canvas-tab">
              关系图
            </Tabs.Trigger>
            <Tabs.Trigger value="table" className="canvas-tab">
              关系表
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="graph" className="canvas-tab-panel">
            <DomainCanvas
              model={model}
              query={query}
              selectedKey={selectedKey}
              visibleRelations={visibleRelations}
              onSelect={setSelectedKey}
            />
            <div className="overlay stats">
              <span>
                域 <b>{domains.length}</b>
              </span>
              <span>
                域间关系 <b>{visibleEdges}</b> / {model.edges.length}
              </span>
              <span>
                关系类型 <b>{visibleRelations.size}</b>
              </span>
            </div>
            <div className="overlay hint">拖拽节点 · 滚轮缩放 · 单击查看详情 · 双击聚焦 · F 适应视图</div>
          </Tabs.Content>

          <Tabs.Content value="table" className="canvas-tab-panel">
            <div className="domain-table">
              <table className="grid">
                <thead>
                  <tr>
                    <th>起点域</th>
                    <th>关系</th>
                    <th>终点域</th>
                    <th>基数</th>
                    <th>边数</th>
                    <th>说的是什么</th>
                  </tr>
                </thead>
                <tbody>
                  {crossDomainRelations.map((relation) => {
                    const from = domainByKey.get(relation.from);
                    const to = domainByKey.get(relation.to);
                    if (!from || !to) return null;
                    return (
                      <tr key={`${relation.relation}-${relation.from}-${relation.to}`}>
                        <td>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => setSelectedKey(from.key)}
                          >
                            <span className="swatch" style={{ background: from.color }} />
                            {from.label}
                          </button>
                        </td>
                        <td className="mono">
                          {relation.relation}
                          {relation.mainline && <span className="tag">主线</span>}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => setSelectedKey(to.key)}
                          >
                            <span className="swatch" style={{ background: to.color }} />
                            {to.label}
                          </button>
                        </td>
                        <td className="mono">{relation.cardinality}</td>
                        <td className="mono">{relation.count}</td>
                        <td className="muted">{relation.meaning}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Tabs.Content>
        </Tabs.Root>
      </section>

      <aside className="detail">
        <DomainPanel domain={selected} onSelect={setSelectedKey} />
      </aside>
    </div>
  );
}
