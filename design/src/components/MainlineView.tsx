import { useMemo, useState } from 'react';
import clsx from 'clsx';

import { artifactById, artifacts, phases } from '../data';
import { Mainline } from '../mainline/Mainline';
import { ArtifactPanel, PhasePanel } from './ArtifactPanel';

/**
 * The mainline view.
 *
 * The mainline is drawn by its own component (`mainline/Mainline.tsx`) —
 * the plan it draws lives in `mainline/plan.ts`.  Nothing about the mainline
 * is configuration; it is code, and it can be expressed however it needs to be.
 */
export function MainlineView({ query }: { query: string }) {
  const [selectedPhase, setSelectedPhase] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const phase = selectedPhase ? (phases.find((item) => item.id === selectedPhase) ?? null) : null;
  const artifact = selectedNode ? (artifacts.find((item) => item.id === selectedNode) ?? null) : null;

  // 搜索：命中的阶段保持醒目，其余的淡出。
  const needle = query.trim().toLowerCase();
  const hits = useMemo(() => {
    if (!needle) return null;
    const matched = new Set<string>();
    for (const item of phases) {
      const inPhase =
        item.label.toLowerCase().includes(needle) ||
        item.question.toLowerCase().includes(needle) ||
        item.note.toLowerCase().includes(needle) ||
        [...item.inputs, ...item.outputs].some((id) => {
          const artifact = artifactById.get(id);
          return artifact ? artifact.name.toLowerCase().includes(needle) : false;
        });
      if (inPhase) matched.add(item.id);
    }
    return matched;
  }, [needle]);

  return (
    <div className="workspace">
      <aside className="sidebar">
        <section className="panel">
          <h2>
            阶段 <span className="count">{phases.length}</span>
          </h2>
          <ul className="phase-list">
            {phases.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={clsx('phase-row', selectedPhase === item.id && 'active', item.lateral && 'lateral')}
                  onClick={() => {
                    setSelectedPhase(item.id);
                    setSelectedNode(null);
                  }}
                >
                  <span className="step">{item.lateral ? '横切' : index + 1}</span>
                  <span className="label">{item.label}</span>
                  <span className="num">{item.outputs.length}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>说明</h2>
          <p className="note">
            域是"关注点"的横向切分，主线是"工作顺序"的纵向推进——两者正交。
            每个阶段分「输入」与「产出」：输入是这一步消费的东西，产出是这一步交付的东西。
            一件制品既在输入又在产出里，说明它早已备好、到此已经就位。
          </p>
          <p className="note">
            从「模块设计」起进入模块范畴——这些步骤都属于某一个模块；
            需求阶段是跨模块的，横切阶段贯穿全程。
          </p>
          <p className="note">
            主线不是配置文件，是一段代码：
            <code>src/mainline/plan.ts</code> 描述阶段，
            <code>src/mainline/Mainline.tsx</code> 把它画出来。
            想换一种表达方式，改组件就行。
          </p>
        </section>
      </aside>

      <section className="flow-pane">
        <Mainline
          selectedPhase={selectedPhase}
          onSelectPhase={(id) => {
            setSelectedPhase(id);
            setSelectedNode(null);
          }}
          onSelectArtifact={(id) => {
            setSelectedNode(id);
            setSelectedPhase(null);
          }}
        />
        {hits && (
          <p className="muted small flow-hint">
            搜索命中 {hits.size} / {phases.length} 个阶段
          </p>
        )}
      </section>

      <aside className="detail">
        {artifact ? (
          <ArtifactPanel artifact={artifact} onSelect={setSelectedNode} mainlineOnly />
        ) : (
          <PhasePanel phase={phase} onSelect={setSelectedNode} />
        )}
      </aside>
    </div>
  );
}
