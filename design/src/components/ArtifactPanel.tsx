import { artifactById, domainColor, phaseById } from '../data';
import type { Artifact, Handoff, Phase } from '../types';

/** The detail panel of the graph views. */
export function ArtifactPanel({
  artifact,
  onSelect,
  mainlineOnly = false,
}: {
  artifact: Artifact | null;
  onSelect: (id: string) => void;
  /** Show only the relations that carry the mainline. */
  mainlineOnly?: boolean;
}) {
  if (!artifact) {
    return (
      <div className="empty">
        点击图中的节点
        <br />
        查看制品定义与关系
      </div>
    );
  }

  const phase = artifact.phase ? phaseById.get(artifact.phase) : undefined;

  // The mainline view keeps only the hand-off relations; the schema view
  // shows every relation the artifact has.
  const outgoing = mainlineOnly
    ? artifact.outgoing.filter((relation) => relation.mainline)
    : artifact.outgoing;
  const incoming = mainlineOnly
    ? artifact.incoming.filter((relation) => relation.mainline)
    : artifact.incoming;
  const hidden =
    artifact.outgoing.length + artifact.incoming.length - (outgoing.length + incoming.length);

  return (
    <div className="panel-body">
      <h3>{artifact.name}</h3>
      <div className="sub">
        {artifact.prefix} · {artifact.idPattern}
      </div>

      <div className="badge-row">
        <span className="badge">
          <span className="swatch" style={{ background: domainColor(artifact.domain) }} />
          {artifact.domainLabel}
        </span>
        {phase && (
          <span className="badge">
            {phase.label}
          </span>
        )}
        {artifact.lateral && <span className="badge">横切</span>}
      </div>

      {artifact.purpose && <p className="note">{artifact.purpose}</p>}
      {artifact.notes && <p className="note">{artifact.notes}</p>}

      {artifact.fields.length > 0 && (
        <>
          <h4>字段 ({artifact.fields.length})</h4>
          <table className="fields">
            <thead>
              <tr>
                <th>字段</th>
                <th>类型</th>
                <th>约束</th>
                <th>说明</th>
              </tr>
            </thead>
            <tbody>
              {artifact.fields.map((field) => (
                <tr key={field.name}>
                  <td className="name">{field.name}</td>
                  <td className="type">{field.type}</td>
                  <td className="constraint">{field.constraint}</td>
                  <td>{field.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {artifact.enums.map((enumTable) => (
        <div key={enumTable.name}>
          <h4>{enumTable.name}</h4>
          <ul className="rel-list">
            {enumTable.values.map((entry) => (
              <li key={entry.value}>
                <div className="rel-link">
                  <span className="rel">{entry.value}</span>
                  <span className="tgt">{entry.meaning}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {artifact.mappings.length > 0 && (
        <>
          <h4>映射到内部制品（as）</h4>
          <ul className="rel-list">
            {artifact.mappings.map((mapping) => (
              <li key={`${mapping.artifactType}-${mapping.artifactId}`}>
                <div className="rel-link">
                  <span className="rel">{mapping.artifactType}</span>
                  <span className="tgt">{mapping.artifactId}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {outgoing.length > 0 && (
        <>
          <h4>出向关系 ({outgoing.length})</h4>
          <RelationList
            relations={outgoing.map((relation) => ({
              relation: relation.relation,
              other: relation.target,
              direction: 'out',
              mainline: relation.mainline,
            }))}
            onSelect={onSelect}
          />
        </>
      )}

      {incoming.length > 0 && (
        <>
          <h4>入向关系 ({incoming.length})</h4>
          <RelationList
            relations={incoming.map((relation) => ({
              relation: relation.relation,
              other: relation.source,
              direction: 'in',
              mainline: relation.mainline,
            }))}
            onSelect={onSelect}
          />
        </>
      )}

      {mainlineOnly && hidden > 0 && (
        <p className="note">
          这里只列主线交接关系，还有 {hidden} 条上下文关系未显示——
          <a href={`#/artifact/${artifact.id}`}>完整关系见制品页</a>。
        </p>
      )}

      <h4>定义文档</h4>
      <p className="note">
        <a href={`#/artifact/${artifact.id}`}>打开完整定义 →</a>
      </p>
    </div>
  );
}

/** The detail panel of the mainline view. */
export function PhasePanel({
  phase,
  onSelect,
}: {
  phase: Phase | null;
  onSelect: (id: string) => void;
}) {
  if (!phase) {
    return (
      <div className="empty">
        点击阶段带
        <br />
        查看该阶段的输入、产出与交接
      </div>
    );
  }

  return (
    <div className="panel-body">
      <h3>{phase.label}</h3>
      <div className="sub">{phase.question}</div>
      {phase.note && <p className="note">{phase.note}</p>}

      <div className="badge-row">
        {phase.lateral && <span className="badge">横切关注点</span>}
        {phase.inModule && <span className="badge">模块内部</span>}
        <span className="badge">{phase.outputs.length} 产出</span>
        <span className="badge">{phase.inputs.length} 输入</span>
        <span className="badge">{phase.handoff.length} 次交接</span>
      </div>

      <ArtifactList title="输入" ids={phase.inputs} onSelect={onSelect} />
      <ArtifactList title="产出" ids={phase.outputs} onSelect={onSelect} />

      <RelationGroup title="交接" relations={phase.handoff} onSelect={onSelect} />
      <RelationGroup title="内部接线" relations={phase.wiring} onSelect={onSelect} />
    </div>
  );
}

/** A group of relations of one phase: 交接 or 内部接线。 */
function RelationGroup({
  title,
  relations,
  onSelect,
}: {
  title: string;
  relations: Handoff[];
  onSelect: (id: string) => void;
}) {
  if (relations.length === 0) return null;
  return (
    <>
      <h4>{title}</h4>
      <ul className="rel-list">
        {relations.map((relation) => {
          const source = artifactById.get(relation.source);
          const target = artifactById.get(relation.target);
          if (!source || !target) return null;
          return (
            <li key={`${relation.source}-${relation.relation}-${relation.target}`}>
              <button type="button" className="rel-link" onClick={() => onSelect(relation.target)}>
                <span className="rel">{relation.relation}</span>
                <span className="tgt">
                  {source.name} → {target.name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function ArtifactList({
  title,
  ids,
  onSelect,
}: {
  title: string;
  ids: string[];
  onSelect: (id: string) => void;
}) {
  if (ids.length === 0) return null;
  return (
    <>
      <h4>{title}</h4>
      <ul className="rel-list">
        {ids.map((id) => {
          const artifact = artifactById.get(id);
          if (!artifact) return null;
          return (
            <li key={id}>
              <button type="button" className="rel-link" onClick={() => onSelect(id)}>
                <span className="rel">{artifact.prefix}</span>
                <span className="tgt">{artifact.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function RelationList({
  relations,
  onSelect,
}: {
  relations: { relation: string; other: string; direction: 'out' | 'in'; mainline: boolean }[];
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="rel-list">
      {relations.map((relation) => {
        const other = artifactById.get(relation.other);
        if (!other) return null;
        return (
          <li key={`${relation.relation}-${relation.other}`}>
            <button type="button" className="rel-link" onClick={() => onSelect(relation.other)}>
              <span className="rel">{relation.relation}</span>
              <span className="tgt">{other.name}</span>
              {relation.mainline && <span className="tag">主线</span>}
              <span className="dir">{relation.direction === 'out' ? '→' : '←'}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

