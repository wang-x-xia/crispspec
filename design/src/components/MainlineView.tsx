import { useMemo, useState } from 'react';
import * as Checkbox from '@radix-ui/react-checkbox';
import clsx from 'clsx';
import { CheckIcon } from '@radix-ui/react-icons';

import { artifacts, stages, taskById, tasks } from '../data';
import { CONNECTION_KINDS, stageNumber, taskNumber } from '../mainline/plan';
import { Mainline } from '../mainline/Mainline';
import { ArtifactPanel, TaskPanel } from './ArtifactPanel';
import type { ConnectionKind } from '../types';

/**
 * The mainline view.
 *
 * The mainline is drawn by its own component (`mainline/Mainline.tsx`) —
 * the plan it draws lives in `mainline/plan.ts`.  Nothing about the mainline
 * is configuration; it is code, and it can be expressed however it needs to be.
 */
export function MainlineView({ query }: { query: string }) {
  const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [visibleKinds, setVisibleKinds] = useState(() => new Set<ConnectionKind>(CONNECTION_KINDS.map((item) => item.kind)));

  const task = selectedTask ? (taskById.get(selectedTask) ?? null) : null;
  const artifact = selectedNode ? (artifacts.find((item) => item.id === selectedNode) ?? null) : null;

  // 搜索：命中的任务保持醒目，其余的淡出。
  const needle = query.trim().toLowerCase();
  const hits = useMemo(() => {
    if (!needle) return null;
    const matched = new Set<string>();
    for (const item of tasks) {
      const inTask =
        item.label.toLowerCase().includes(needle) ||
        item.question.toLowerCase().includes(needle) ||
        item.note.toLowerCase().includes(needle) ||
        [...item.inputs, ...item.outputs].some((ref) => {
          const found = artifacts.find((artifact) => artifact.id === ref.id);
          return found ? found.name.toLowerCase().includes(needle) : false;
        });
      if (inTask) matched.add(item.id);
    }
    return matched;
  }, [needle]);

  const toggleKind = (kind: ConnectionKind) => {
    setVisibleKinds((current) => {
      const next = new Set(current);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };

  const selectTask = (id: string | null) => {
    setSelectedTask(id);
    setSelectedNode(null);
  };

  return (
    <div className="workspace">
      <aside className="sidebar">
        <section className="panel">
          <h2>
            阶段 <span className="count">{stages.length}</span>
            {hits && <span className="count">命中 {hits.size} / {tasks.length}</span>}
          </h2>
          <ul className="stage-list">
            {stages.map((stage) => (
              <li key={stage.id}>
                <div className={clsx('stage-row', stage.lateral && 'lateral')}>
                  <span className="step">{stageNumber(stage.id) ?? '横切'}</span>
                  <span className="label">{stage.label}</span>
                  <span className="num">{stage.tasks.length}</span>
                </div>
                <ul className="task-list">
                  {stage.tasks.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={clsx('task-row', selectedTask === item.id && 'active', hits && !hits.has(item.id) && 'off')}
                        onClick={() => selectTask(selectedTask === item.id ? null : item.id)}
                      >
                        <span className="step">{taskNumber(item.id) ?? '横'}</span>
                        <span className="label">{item.label}</span>
                        <span className="num">{item.outputs.length}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>连接类型</h2>
          <ul className="filter-list">
            {CONNECTION_KINDS.map((item) => {
              const on = visibleKinds.has(item.kind);
              return (
                <li key={item.kind}>
                  <label className={clsx('filter-row', !on && 'off')}>
                    <Checkbox.Root
                      className="checkbox"
                      checked={on}
                      onCheckedChange={() => toggleKind(item.kind)}
                    >
                      <Checkbox.Indicator className="checkbox-indicator">
                        <CheckIcon />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    <span className="label">{item.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel">
          <h2>说明</h2>
          <p className="note">
            主线是<strong>阶段 + 任务</strong>两级：阶段是一大块工作，任务是阶段里
            一个可交付的步骤。任务之间的连线不是装饰——每一条都是制品之间真实存在的关系边。
          </p>
          <p className="note">
            工作不是一条直线：<strong>回流</strong>是后面的工作回头改前面的东西，
            <strong>横切</strong>是贯穿全程的关注点，<strong>语义对齐</strong>是业务概念到内部制品的映射。
          </p>
          <p className="note">
            主线不是配置文件，是一段代码：
            <code>src/mainline/plan.ts</code> 描述阶段与任务，
            <code>src/mainline/Mainline.tsx</code> 把它画出来。
          </p>
        </section>
      </aside>

      <section className="canvas">
        <Mainline
          selectedTask={selectedTask}
          onSelectTask={selectTask}
          visibleKinds={visibleKinds}
          query={query}
        />
      </section>

      <aside className="detail">
        {artifact ? (
          <ArtifactPanel artifact={artifact} onSelect={setSelectedNode} mainlineOnly />
        ) : (
          <TaskPanel task={task} onSelect={setSelectedNode} onSelectTask={selectTask} />
        )}
      </aside>
    </div>
  );
}
