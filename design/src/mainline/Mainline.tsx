import clsx from 'clsx';

import { artifactById, domainColor } from '../data';
import { LATERAL_PHASES, MAINLINE_PHASES } from './plan';
import type { Handoff, Phase } from '../types';

/**
 * The mainline, drawn.
 *
 * The plan itself lives in `plan.ts` — this component only decides how it
 * looks.  Every phase becomes a block: what it answers, what it consumes,
 * what it delivers, and the edges that connect it to the rest.
 */
export function Mainline({
  selectedPhase,
  onSelectPhase,
  onSelectArtifact,
}: {
  selectedPhase: string | null;
  onSelectPhase: (id: string | null) => void;
  onSelectArtifact: (id: string) => void;
}) {
  return (
    <div className="mainline">
      <div className="mainline-track">
        {MAINLINE_PHASES.map((phase, index) => (
          <PhaseBlock
            key={phase.id}
            phase={phase}
            index={index}
            selected={selectedPhase === phase.id}
            onSelectPhase={onSelectPhase}
            onSelectArtifact={onSelectArtifact}
          />
        ))}
      </div>

      <section className="lateral-group">
        <h2 className="lateral-title">
          横切关注点
          <span className="muted small">
            它们不推进主线，但贯穿全程——产出都是早已备好的东西
          </span>
        </h2>
        <div className="mainline-track">
          {LATERAL_PHASES.map((phase) => (
            <PhaseBlock
              key={phase.id}
              phase={phase}
              index={-1}
              selected={selectedPhase === phase.id}
              onSelectPhase={onSelectPhase}
              onSelectArtifact={onSelectArtifact}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

/** One phase of the mainline. */
function PhaseBlock({
  phase,
  index,
  selected,
  onSelectPhase,
  onSelectArtifact,
}: {
  phase: Phase;
  index: number;
  selected: boolean;
  onSelectPhase: (id: string | null) => void;
  onSelectArtifact: (id: string) => void;
}) {
  return (
    <article
      className={clsx('phase-block', phase.lateral && 'lateral', selected && 'selected')}
      onClick={() => onSelectPhase(selected ? null : phase.id)}
    >
      <header className="phase-head">
        <span className="step">{phase.lateral ? '横切' : index + 1}</span>
        <div className="phase-titles">
          <h2>{phase.label}</h2>
          <p className="phase-question">{phase.question}</p>
        </div>
        <div className="phase-tags">
          {phase.inModule && <span className="tag module">模块内</span>}
          <span className="tag">{phase.outputs.length} 产出</span>
          <span className="tag">{phase.inputs.length} 输入</span>
        </div>
      </header>

      {phase.note && <p className="phase-note">{phase.note}</p>}

      <div className="phase-grid">
        <ArtifactColumn
          title="输入"
          hint="这一步消费的东西"
          ids={phase.inputs}
          onSelect={onSelectArtifact}
        />
        <ArtifactColumn
          title="产出"
          hint="这一步交付的东西"
          ids={phase.outputs}
          onSelect={onSelectArtifact}
        />
        <EdgeColumn title="交接" hint="这一步与主线的接口" edges={phase.handoff} onSelect={onSelectArtifact} />
        <EdgeColumn title="内部接线" hint="这一步内部怎么咬合" edges={phase.wiring} onSelect={onSelectArtifact} />
      </div>
    </article>
  );
}

/** A column of artifacts — the inputs or the outputs of a phase. */
function ArtifactColumn({
  title,
  hint,
  ids,
  onSelect,
}: {
  title: string;
  hint: string;
  ids: string[];
  onSelect: (id: string) => void;
}) {
  return (
    <div className="phase-col">
      <h3>
        {title}
        <span className="muted small">{hint}</span>
      </h3>
      {ids.length === 0 ? (
        <p className="muted small">—</p>
      ) : (
        <ul className="chip-list">
          {ids.map((id) => {
            const artifact = artifactById.get(id);
            if (!artifact) return null;
            return (
              <li key={id}>
                <button
                  type="button"
                  className="chip"
                  style={{ ['--domain' as string]: domainColor(artifact.domain) }}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect(id);
                  }}
                >
                  <span className="swatch" style={{ background: domainColor(artifact.domain) }} />
                  {artifact.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** A column of edges — the hand-offs or the wiring of a phase. */
function EdgeColumn({
  title,
  hint,
  edges,
  onSelect,
}: {
  title: string;
  hint: string;
  edges: Handoff[];
  onSelect: (id: string) => void;
}) {
  return (
    <div className="phase-col">
      <h3>
        {title}
        <span className="muted small">{hint}</span>
      </h3>
      {edges.length === 0 ? (
        <p className="muted small">—</p>
      ) : (
        <ul className="edge-list">
          {edges.map((edge) => {
            const source = artifactById.get(edge.source);
            const target = artifactById.get(edge.target);
            if (!source || !target) return null;
            return (
              <li key={`${edge.source}-${edge.relation}-${edge.target}`}>
                <button
                  type="button"
                  className="edge-row"
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect(edge.target);
                  }}
                >
                  <span className="rel">{edge.relation}</span>
                  <span className="tgt">
                    {source.name} → {target.name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
