import { useMemo, useState } from 'react';
import * as ToggleGroup from '@radix-ui/react-toggle-group';

import { artifacts, domains, stageById, taskById } from '../data';

/** The index of every artifact type. */
export function ArtifactIndex({ query }: { query: string }) {
  const [domain, setDomain] = useState<string>('all');

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return artifacts.filter((artifact) => {
      if (domain !== 'all' && artifact.domain !== domain) return false;
      if (!needle) return true;
      return (
        artifact.name.toLowerCase().includes(needle) ||
        artifact.id.toLowerCase().includes(needle) ||
        artifact.prefix.toLowerCase().includes(needle) ||
        artifact.purpose.toLowerCase().includes(needle) ||
        artifact.domainLabel.toLowerCase().includes(needle)
      );
    });
  }, [domain, query]);

  const grouped = useMemo(() => {
    const groups = new Map<string, typeof artifacts>();
    for (const artifact of filtered) {
      const list = groups.get(artifact.domain) ?? [];
      list.push(artifact);
      groups.set(artifact.domain, list);
    }
    return [...groups.entries()];
  }, [filtered]);

  return (
    <div className="page">
      <section className="section">
        <div className="page-head">
          <div>
            <h1>制品清单</h1>
            <p className="muted">
              {filtered.length} / {artifacts.length} 种制品。点开任意一种，看它的字段、枚举、关系与完整说明。
            </p>
          </div>
          <ToggleGroup.Root
            type="single"
            className="filter-chips"
            value={domain}
            onValueChange={(value) => {
              if (value) setDomain(value);
            }}
          >
            <ToggleGroup.Item className="chip" value="all">
              全部
            </ToggleGroup.Item>
            {domains.map((item) => (
              <ToggleGroup.Item key={item.key} className="chip" value={item.key}>
                <span className="swatch" style={{ background: item.color }} />
                {item.label}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        </div>

        {grouped.map(([key, list]) => {
          const info = domains.find((item) => item.key === key);
          return (
            <section key={key} className="artifact-group">
              <h2>
                <span className="swatch" style={{ background: info?.color }} />
                {info?.label ?? list[0]?.domainLabel ?? key}
                <span className="count">{list.length}</span>
              </h2>
              <div className="card-grid">
                {list.map((artifact) => {
                  const task = artifact.task ? taskById.get(artifact.task) : undefined;
                  const stage = artifact.stage ? stageById.get(artifact.stage) : undefined;
                  return (
                    <a key={artifact.id} className="artifact-card" href={`#/artifact/${artifact.id}`}>
                      <div className="card-head">
                        <h3>{artifact.name}</h3>
                        <span className="mono prefix">{artifact.prefix}</span>
                      </div>
                      <p>{artifact.purpose}</p>
                      <div className="card-foot">
                        <span>{artifact.fields.length} 字段</span>
                        <span>{artifact.outgoing.length + artifact.incoming.length} 关系</span>
                        {stage && <span>{stage.label}</span>}
                        {task && <span>{task.label}</span>}
                      </div>
                    </a>
                  );
                })}
              </div>
            </section>
          );
        })}
      </section>
    </div>
  );
}
