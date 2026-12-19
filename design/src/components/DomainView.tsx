import { useMemo, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import clsx from 'clsx';

import { artifactsByDomain, domainByKey, domainRelations, domains } from '../data';
import { buildDomainGraph } from '../graph/domain-layout';
import { DomainCanvas } from './DomainCanvas';
import { DomainPanel } from './DomainPanel';

/**
 * The domain view.
 *
 * The schema view answers "which artifact relates to which"; this one
 * answers the same question one level up — which domain relates to
 * which, and what happens between them.
 */
export function DomainView({ query }: { query: string }) {
  const model = useMemo(
    () => buildDomainGraph(domains, domainRelations, artifactsByDomain),
    [],
  );

  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const selected = selectedKey ? (domainByKey.get(selectedKey) ?? null) : null;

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
          <h2>说明</h2>
          <p className="note">
            域之间的关系是<strong>描述性</strong>的：只用一个短关系词说明两个域之间在发生什么，
            读作「起点域 -关系→ 终点域」。
          </p>
          <p className="note">
            它独立于制品级的关系边声明——那边才有关系名、基数与方向。
            两份声明互不派生。
          </p>
          <p className="note">
            Module 不属于任何域，因此不出现在这张图里。
          </p>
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
              onSelect={setSelectedKey}
            />
            <div className="overlay stats">
              <span>
                域 <b>{domains.length}</b>
              </span>
              <span>
                域间关系 <b>{model.edges.length}</b>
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
                  </tr>
                </thead>
                <tbody>
                  {domainRelations.map((relation) => {
                    const from = domainByKey.get(relation.from);
                    const to = domainByKey.get(relation.to);
                    if (!from || !to) return null;
                    return (
                      <tr key={`${relation.from}-${relation.to}`}>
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
                        <td>
                          <span className="rel">{relation.relation}</span>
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
