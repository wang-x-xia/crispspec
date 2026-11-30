import { domainByKey, domainRelationsByDomain, artifactsByDomain } from '../data';
import type { Domain, DomainRelation } from '../types';

interface DomainPanelProps {
  domain: Domain | null;
  onSelect: (key: string) => void;
}

/** The detail panel of the domain view. */
export function DomainPanel({ domain, onSelect }: DomainPanelProps) {
  if (!domain) {
    return (
      <div className="empty">
        点击图中的域
        <br />
        查看它关心什么、与谁相连
      </div>
    );
  }

  const relations = domainRelationsByDomain.get(domain.key);
  const artifacts = artifactsByDomain.get(domain.key) ?? [];

  return (
    <div className="panel-body">
      <h3>{domain.label}</h3>
      <div className="sub">{domain.question}</div>

      <div className="badge-row">
        <span className="badge">
          <span className="swatch" style={{ background: domain.color }} />
          {artifacts.length} 种制品
        </span>
        <span className="badge">{relations?.outgoing.length ?? 0} 条出向</span>
        <span className="badge">{relations?.incoming.length ?? 0} 条入向</span>
      </div>

      {domain.goal && <p className="note">{domain.goal}</p>}

      {artifacts.length > 0 && (
        <>
          <h4>域内制品 ({artifacts.length})</h4>
          <ul className="rel-list">
            {artifacts.map((artifact) => (
              <li key={artifact.id}>
                <a className="rel-link" href={`#/artifact/${artifact.id}`}>
                  <span className="rel">{artifact.prefix}</span>
                  <span className="tgt">{artifact.name}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}

      <RelationGroup
        title="出向关系"
        relations={relations?.outgoing ?? []}
        direction="out"
        onSelect={onSelect}
      />
      <RelationGroup
        title="入向关系"
        relations={relations?.incoming ?? []}
        direction="in"
        onSelect={onSelect}
      />

      {(relations?.internal.length ?? 0) > 0 && (
        <>
          <h4>域内关系 ({relations?.internal.length})</h4>
          <ul className="rel-list">
            {relations?.internal.map((relation) => (
              <li key={`${relation.relation}-${relation.to}`}>
                <div className="rel-link">
                  <span className="rel">{relation.relation}</span>
                  <span className="tgt">{relation.count} 条边</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <h4>说明文档</h4>
      <p className="note">
        <a href={`#/doc/${domain.doc}`}>打开域说明 →</a>
      </p>
    </div>
  );
}

/** The relations that leave a domain, or the ones that come into it. */
function RelationGroup({
  title,
  relations,
  direction,
  onSelect,
}: {
  title: string;
  relations: DomainRelation[];
  direction: 'out' | 'in';
  onSelect: (key: string) => void;
}) {
  if (relations.length === 0) return null;
  return (
    <>
      <h4>
        {title} ({relations.length})
      </h4>
      <ul className="rel-list">
        {relations.map((relation) => {
          const other = domainByKey.get(direction === 'out' ? relation.to : relation.from);
          if (!other) return null;
          return (
            <li key={`${relation.relation}-${relation.from}-${relation.to}`}>
              <button
                type="button"
                className="rel-link"
                onClick={() => onSelect(other.key)}
                title={relation.meaning}
              >
                <span className="rel">{relation.relation}</span>
                <span className="tgt">
                  {direction === 'out' ? '→ ' : '← '}
                  {other.label}
                </span>
                <span className="num">{relation.count}</span>
                {relation.mainline && <span className="tag">主线</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
