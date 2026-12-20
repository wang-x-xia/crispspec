import { artifactById, domainColor, stageById, taskById } from '../data';
import { connectionsOfTask, owningTask, stageOf, taskNumber } from '../mainline/plan';
import type { Artifact, ArtifactRef, Connection, Task } from '../types';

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
        查看制品结构与关系
      </div>
    );
  }

  const task = artifact.task ? taskById.get(artifact.task) : undefined;
  const stage = artifact.stage ? stageById.get(artifact.stage) : undefined;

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
        {stage && <span className="badge">{stage.label}</span>}
        {task && <span className="badge">{task.label}</span>}
        {artifact.lateral && <span className="badge">横切</span>}
      </div>

      {artifact.purpose && <p className="note">{artifact.purpose}</p>}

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
                  <td>{field.desc}</td>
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

      <h4>说明文档</h4>
      <p className="note">
        <a href={`#/doc/${artifact.definition}`}>打开说明文档 →</a>
      </p>
    </div>
  );
}

/** The detail panel of the mainline view — one task. */
export function TaskPanel({
  task,
  onSelect,
  onSelectTask,
}: {
  task: Task | null;
  onSelect: (id: string) => void;
  onSelectTask: (id: string) => void;
}) {
  if (!task) {
    return (
      <div className="empty">
        点击流程图里的任务
        <br />
        查看它的输入、产出与接线
      </div>
    );
  }

  const stage = stageOf(task.id);
  const { incoming, outgoing, wiring } = connectionsOfTask(task.id);

  return (
    <div className="panel-body">
      <h3>{task.label}</h3>
      <div className="sub">{task.question}</div>
      {stage && (
        <p className="note">
          属于阶段 <strong>{stage.label}</strong> —— {stage.question}
        </p>
      )}
      {task.note && <p className="note">{task.note}</p>}

      <div className="badge-row">
        {task.inModule && <span className="badge">模块内部</span>}
        {stage?.lateral && <span className="badge">横切关注点</span>}
        <span className="badge">{task.inputs.length} 输入</span>
        <span className="badge">{task.outputs.length} 产出</span>
        <span className="badge">{wiring.length} 内部接线</span>
        <span className="badge">{incoming.length + outgoing.length} 条连接</span>
      </div>

      <RefList title="输入" hint="这一步消费的东西" refs={task.inputs} onSelect={onSelect} />
      <RefList title="产出" hint="这一步交付的东西" refs={task.outputs} onSelect={onSelect} />

      {wiring.length > 0 && (
        <>
          <h4>内部接线</h4>
          <ul className="rel-list">
            {wiring.map((connection) => (
              <ConnectionRow
                key={`${connection.source}-${connection.relation}-${connection.target}`}
                connection={connection}
                onSelect={onSelect}
              />
            ))}
          </ul>
        </>
      )}

      {incoming.length > 0 && (
        <TaskConnections title="连入" direction="in" connections={incoming} onSelectTask={onSelectTask} onSelect={onSelect} />
      )}

      {outgoing.length > 0 && (
        <TaskConnections title="连出" direction="out" connections={outgoing} onSelectTask={onSelectTask} onSelect={onSelect} />
      )}
    </div>
  );
}

/** A list of artifacts with the role they play in this task. */
function RefList({
  title,
  hint,
  refs,
  onSelect,
}: {
  title: string;
  hint: string;
  refs: ArtifactRef[];
  onSelect: (id: string) => void;
}) {
  if (refs.length === 0) return null;
  return (
    <>
      <h4>
        {title} <span className="muted small">{hint}</span>
      </h4>
      <ul className="rel-list">
        {refs.map((ref) => {
          const artifact = artifactById.get(ref.id);
          if (!artifact) return null;
          return (
            <li key={ref.id}>
              <button type="button" className="rel-link" onClick={() => onSelect(ref.id)}>
                <span className="rel">{artifact.prefix}</span>
                <span className="tgt">{artifact.name}</span>
              </button>
              {ref.role && <p className="rel-meaning">{ref.role}</p>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** The connections of a task, grouped by the task on the other end. */
function TaskConnections({
  title,
  direction,
  connections,
  onSelectTask,
  onSelect,
}: {
  title: string;
  direction: 'in' | 'out';
  connections: Connection[];
  onSelectTask: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  const groups = new Map<string, Connection[]>();
  for (const connection of connections) {
    const artifact = direction === 'in' ? connection.source : connection.target;
    const other = owningTask(artifact);
    if (!other) continue;
    const list = groups.get(other.id) ?? [];
    list.push(connection);
    groups.set(other.id, list);
  }

  return (
    <>
      <h4>{title}</h4>
      <ul className="rel-list">
        {[...groups.entries()].map(([otherId, list]) => {
          const other = taskById.get(otherId);
          if (!other) return null;
          const stage = stageOf(other.id);
          return (
            <li key={otherId}>
              <button type="button" className="rel-link" onClick={() => onSelectTask(other.id)}>
                <span className="rel">{taskNumber(other.id) ?? '横'}</span>
                <span className="tgt">{other.label}</span>
                <span className="muted small">{stage?.label}</span>
              </button>
              <ul className="rel-list sub-list">
                {list.map((connection) => (
                  <ConnectionRow
                    key={`${connection.source}-${connection.relation}-${connection.target}`}
                    connection={connection}
                    onSelect={onSelect}
                  />
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** One relation row. */
function ConnectionRow({
  connection,
  onSelect,
}: {
  connection: Connection;
  onSelect: (id: string) => void;
}) {
  const source = artifactById.get(connection.source);
  const target = artifactById.get(connection.target);
  if (!source || !target) return null;
  return (
    <li>
      <button type="button" className="rel-link" onClick={() => onSelect(connection.target)}>
        <span className="rel">{connection.relation}</span>
        <span className="tgt">
          {source.name} → {target.name}
        </span>
      </button>
      {connection.note && <p className="rel-meaning">{connection.note}</p>}
    </li>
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
