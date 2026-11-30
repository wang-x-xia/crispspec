import { useMemo, useState } from 'react';

import { artifacts, edges, phaseById, phases } from '../data';
import { buildGraph } from '../graph/layout';
import { ArtifactPanel, PhasePanel } from './ArtifactPanel';
import { GraphCanvas } from './GraphCanvas';

/** The mainline view: the ten vertical phases and the three lateral ones. */
export function MainlineView({ query }: { query: string }) {
  // Only the hand-off edges carry the mainline; the other relations are
  // context and belong to the schema view.
  const mainlineEdges = useMemo(() => edges.filter((edge) => edge.mainline), []);
  const model = useMemo(() => buildGraph(artifacts, mainlineEdges, phases, 'mainline'), [mainlineEdges]);
  const [selectedPhase, setSelectedPhase] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const phase = selectedPhase ? (phaseById.get(selectedPhase) ?? null) : null;
  const artifact = selectedNode ? (artifacts.find((item) => item.id === selectedNode) ?? null) : null;

  const visibleDomains = useMemo(() => new Set(artifacts.map((item) => item.domain)), []);
  // The mainline view draws no relation edges at all.
  const visibleRelations = useMemo(() => new Set<string>(), []);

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
                  className={`phase-row${selectedPhase === item.id ? ' active' : ''}${item.lateral ? ' lateral' : ''}`}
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
          <h2>图例</h2>
          <ul className="legend-list">
            <li>
              <i className="dot frame" /> 模块内部范围
            </li>
            <li>
              <i className="dot lateral" /> 横切关注点
            </li>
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
            从「契约定义」起进入模块范畴——框框里的这些步骤都属于某一个模块；
            需求阶段是跨模块的，横切阶段贯穿全程。
          </p>
          <p className="note">
            这里只呈现主线的骨架：阶段、输入、产出，
            以及每个阶段的交接清单（点阶段带看）。
            关系边全部留在
            <a href="#/graph">体系图</a>里。
          </p>
        </section>
      </aside>

      <section className="canvas">
        <GraphCanvas
          model={model}
          mode="mainline"
          phases={phases}
          layout="force"
          showLabels={false}
          dimMode={false}
          query={query}
          selectedId={selectedNode}
          visibleDomains={visibleDomains}
          visibleRelations={visibleRelations}
          onSelectNode={(id) => {
            setSelectedNode(id);
            if (id) setSelectedPhase(null);
          }}
          onSelectPhase={(id) => {
            setSelectedPhase(id);
            setSelectedNode(null);
          }}
        />
        <div className="overlay stats">
          <span>
            阶段 <b>{phases.length}</b>
          </span>
          <span>
            交接 <b>{mainlineEdges.length}</b>
          </span>
          <span>
            制品 <b>{artifacts.length}</b>
          </span>
        </div>
        <div className="overlay hint">
          点击阶段带查看该阶段与交接 · 点击节点查看制品
        </div>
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
