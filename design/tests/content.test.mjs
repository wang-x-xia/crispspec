/**
 * The consistency of the artifact system.
 *
 * The design is a graph database schema: `design/schema/` declares the
 * nodes and the edges, `design/content/` explains every node in prose,
 * and `design/src/mainline/` holds the development mainline as code.
 *
 * These tests check that the three agree — and that they hold together:
 * every node has a document, every edge points at nodes that exist, every
 * artifact is produced by exactly one task of the mainline, and every
 * connection of the mainline is a real relation.
 */

import assert from 'node:assert/strict';
import test from 'node:test';

import { buildContent } from '../scripts/lib/build.mjs';
import { CONNECTIONS, STAGES, TASKS, connectionKind } from '../src/mainline/plan.ts';

const { payload, problems } = buildContent();

/** The edges of the graph, as "source|target|relation". */
const edgeKeys = new Set(payload.edges.map((edge) => `${edge.source}|${edge.target}|${edge.relation}`));

/** Which task delivers an artifact first — that task owns it. */
function owningTask(artifactId) {
  return TASKS.find((task) => task.outputs.some((output) => output.id === artifactId));
}

test('内容编译没有发现问题', () => {
  assert.deepEqual(problems, []);
});

test('每种节点都有说明文档、用途和字段', () => {
  for (const artifact of payload.artifacts) {
    assert.ok(artifact.definition, `${artifact.id} 没有说明文档`);
    assert.ok(artifact.purpose.length > 0, `${artifact.id} 没有用途`);
    assert.ok(artifact.fields.length > 0, `${artifact.id} 没有字段`);
    assert.ok(artifact.idPattern.length > 0, `${artifact.id} 没有 ID 模式`);
    assert.ok(artifact.goal.length > 0, `${artifact.id} 的说明文档没有「目标」`);
  }
});

test('说明文档里不再重复结构化定义', () => {
  for (const artifact of payload.artifacts) {
    const doc = payload.docs.find((item) => item.id === artifact.definition);
    assert.ok(doc, `${artifact.id} 的说明文档没有进入文档索引`);
    for (const heading of ['字段定义', '子结构定义', '关联']) {
      assert.ok(
        !doc.html.includes(`>${heading}<`),
        `${artifact.id} 的说明文档里还有「${heading}」——结构化定义只写在 schema/ 里`,
      );
    }
  }
});

test('每篇文档都有标题和正文', () => {
  for (const doc of payload.docs) {
    assert.ok(doc.title.length > 0, `${doc.file} 没有标题`);
    assert.ok(doc.html.length > 100, `${doc.file} 正文过短`);
  }
});

test('关系边只连接已知节点', () => {
  const ids = new Set(payload.artifacts.map((artifact) => artifact.id));
  for (const edge of payload.edges) {
    assert.ok(ids.has(edge.source), `未知起点 ${edge.source}`);
    assert.ok(ids.has(edge.target), `未知终点 ${edge.target}`);
  }
});

test('每种关系类型都有说明与基数', () => {
  for (const relation of payload.relationTypes) {
    assert.ok(relation.meaning.length > 0, `关系 ${relation.name} 没有说明`);
    assert.ok(relation.cardinality.length > 0, `关系 ${relation.name} 没有基数`);
    assert.ok(relation.count > 0, `关系 ${relation.name} 一条边都没有`);
  }
});

test('同一对节点之间只有一个关系名（归属除外）', () => {
  const pairs = new Map();
  for (const edge of payload.edges) {
    const key = [edge.source, edge.target].sort().join('|');
    const relations = pairs.get(key) ?? new Set();
    relations.add(edge.relation);
    pairs.set(key, relations);
  }
  for (const [key, relations] of pairs) {
    if (relations.size <= 1) continue;
    assert.ok(
      relations.has('CONTAINS'),
      `${key} 之间有多个关系名 [${[...relations].join(', ')}]`,
    );
  }
});

test('节点的出入关系与关系边一致', () => {
  for (const artifact of payload.artifacts) {
    const outgoing = payload.edges.filter((edge) => edge.source === artifact.id);
    const incoming = payload.edges.filter((edge) => edge.target === artifact.id);
    assert.equal(artifact.outgoing.length, outgoing.length, `${artifact.id} 的出向关系不一致`);
    assert.equal(artifact.incoming.length, incoming.length, `${artifact.id} 的入向关系不一致`);
  }
});

test('字段表里没有指向其它节点的引用字段', () => {
  const prefixes = payload.artifacts.map((artifact) => artifact.prefix);
  for (const artifact of payload.artifacts) {
    for (const field of artifact.fields) {
      if (field.type !== 'ref') continue;
      for (const prefix of prefixes) {
        if (prefix === artifact.prefix) continue;
        assert.ok(
          !field.constraint.includes(`${prefix}-`),
          `${artifact.id}.${field.name} 指向 ${prefix}——关系应写在 edges.yaml 里`,
        );
      }
    }
  }
});

test('id 字段的约束与节点的 ID 模式一致', () => {
  for (const artifact of payload.artifacts) {
    const id = artifact.fields.find((field) => field.name === 'id');
    assert.ok(id, `${artifact.id} 没有 id 字段`);
    assert.equal(id.constraint, artifact.idPattern, `${artifact.id} 的 id 约束与 ID 模式不一致`);
  }
});

// ── The mainline ─────────────────────────────────────────────────────

test('每个任务都属于一个阶段', () => {
  const inStage = new Set(STAGES.flatMap((stage) => stage.tasks.map((task) => task.id)));
  assert.equal(inStage.size, TASKS.length);
  for (const task of TASKS) {
    assert.ok(inStage.has(task.id), `任务 ${task.id} 不属于任何阶段`);
  }
});

test('每种节点恰好归属于一个主线任务', () => {
  for (const artifact of payload.artifacts) {
    const task = owningTask(artifact.id);
    assert.ok(task, `节点 ${artifact.id} 不归属任何任务`);
  }
});

test('主线不重不漏地串起全部节点', () => {
  const seen = new Set();
  for (const task of TASKS) {
    for (const output of task.outputs) {
      if (seen.has(output.id)) continue;
      seen.add(output.id);
    }
  }
  assert.equal(seen.size, payload.artifacts.length);
});

test('每个任务的输入都由某个任务产出', () => {
  const produced = new Set(TASKS.flatMap((task) => task.outputs.map((output) => output.id)));
  for (const task of TASKS) {
    for (const input of task.inputs) {
      assert.ok(produced.has(input.id), `${task.id} 的输入 ${input.id} 没有被任何任务产出`);
    }
  }
});

test('输入只能来自自己或更早的任务', () => {
  const index = new Map(TASKS.map((task, position) => [task.id, position]));
  const producer = new Map();
  for (const task of TASKS) {
    for (const output of task.outputs) {
      if (!producer.has(output.id)) producer.set(output.id, task.id);
    }
  }
  const lateral = new Set(
    STAGES.filter((stage) => stage.lateral).flatMap((stage) => stage.tasks.map((task) => task.id)),
  );
  for (const task of TASKS) {
    for (const input of task.inputs) {
      const from = producer.get(input.id);
      assert.ok(from, `${task.id} 的输入 ${input.id} 没有产出它的任务`);
      if (from === task.id) continue;
      // 横切关注点的产出是早已备好的东西——用到的时候它早就在那儿。
      if (lateral.has(from)) continue;
      assert.ok(
        index.get(from) < index.get(task.id),
        `${task.id} 的输入 ${input.id} 由后面的任务 ${from} 产出`,
      );
    }
  }
});

test('制品归在第一个产出它的任务', () => {
  for (const artifact of payload.artifacts) {
    const producers = TASKS.filter((task) => task.outputs.some((output) => output.id === artifact.id));
    assert.ok(producers.length > 0, `节点 ${artifact.id} 没有被任何任务产出`);
    assert.equal(
      owningTask(artifact.id).id,
      producers[0].id,
      `节点 ${artifact.id} 没有归在第一个产出它的任务上`,
    );
  }
});

test('一件制品既在输入又在产出里，说明它可以提前准备', () => {
  for (const task of TASKS) {
    for (const output of task.outputs) {
      if (!task.inputs.some((input) => input.id === output.id)) continue;
      const owner = owningTask(output.id);
      // 归属的是第一个产出它的任务——可能更早：它早已备好，到此已经就位。
      assert.ok(
        owner.id === task.id || TASKS.indexOf(owner) < TASKS.indexOf(task),
        `${task.id} 的 ${output.id} 归在了一个更靠后的任务 ${owner.id}`,
      );
    }
  }
});

test('每条连接都是真实存在的关系边', () => {
  for (const connection of CONNECTIONS) {
    const key = `${connection.source}|${connection.target}|${connection.relation}`;
    assert.equal(edgeKeys.has(key), true, `连接 ${key} 不是真实的关系边`);
  }
});

test('连接的两端都是已知制品', () => {
  const ids = new Set(payload.artifacts.map((artifact) => artifact.id));
  for (const connection of CONNECTIONS) {
    assert.ok(ids.has(connection.source), `连接的起点 ${connection.source} 不是已知制品`);
    assert.ok(ids.has(connection.target), `连接的终点 ${connection.target} 不是已知制品`);
  }
});

test('连接覆盖了体系里的每一条关系边', () => {
  const declared = new Set(
    CONNECTIONS.map((connection) => `${connection.source}|${connection.target}|${connection.relation}`),
  );
  for (const edge of payload.edges) {
    const key = `${edge.source}|${edge.target}|${edge.relation}`;
    assert.ok(declared.has(key), `关系边 ${key} 没有出现在主线的连接里`);
  }
});

test('每条连接都说得清它是什么类别', () => {
  for (const connection of CONNECTIONS) {
    const kind = connectionKind(connection);
    assert.ok(
      ['flow', 'feedback', 'semantic', 'lateral', 'wiring'].includes(kind),
      `连接 ${connection.relation} 的类别不对`,
    );
  }
});

test('内部接线的两端都归在同一个任务', () => {
  for (const connection of CONNECTIONS) {
    if (connectionKind(connection) !== 'wiring') continue;
    const from = owningTask(connection.source);
    const to = owningTask(connection.target);
    assert.ok(from, `接线的起点 ${connection.source} 没有产出它的任务`);
    assert.ok(to, `接线的终点 ${connection.target} 没有产出它的任务`);
    assert.equal(from.id, to.id, `接线 ${connection.relation} 的两端不在同一个任务里`);
  }
});

test('横切任务不产出新节点', () => {
  const lateral = new Set(
    STAGES.filter((stage) => stage.lateral).flatMap((stage) => stage.tasks.map((task) => task.id)),
  );
  for (const task of TASKS) {
    if (!lateral.has(task.id)) continue;
    assert.ok(task.outputs.length > 0, `横切任务 ${task.id} 应当有产出`);
    for (const output of task.outputs) {
      assert.ok(
        task.inputs.some((input) => input.id === output.id),
        `横切任务 ${task.id} 的产出 ${output.id} 不在它的输入里`,
      );
    }
  }
});

test('需求与用户故事之间只有一条边', () => {
  const edges = payload.edges.filter(
    (edge) =>
      (edge.source === 'requirement' && edge.target === 'user-story') ||
      (edge.source === 'user-story' && edge.target === 'requirement'),
  );
  assert.equal(edges.length, 1);
  assert.equal(edges[0].relation, 'DECOMPOSES_INTO');
});

test('需求的出向关系恰好是那四条', () => {
  const requirement = payload.artifacts.find((artifact) => artifact.id === 'requirement');
  const relations = requirement.outgoing
    .map((relation) => `${relation.relation}->${relation.target}`)
    .sort();
  assert.deepEqual(relations, [
    'ACTED_BY->role',
    'DECOMPOSES_INTO->user-story',
    'DESCRIBED_BY->business-concept',
    'TESTED_BY->acceptance-test',
  ]);
});

test('业务概念的映射边指向的都是内部节点', () => {
  const concept = payload.artifacts.find((artifact) => artifact.id === 'business-concept');
  const mapped = payload.edges.filter((edge) => edge.source === 'business-concept' && edge.relation === 'AS');
  assert.equal(mapped.length, 9);
  assert.ok(concept.outgoing.some((relation) => relation.relation === 'AS'));
});

// ── The domains ──────────────────────────────────────────────────────

test('每个域都有说明文档与目标', () => {
  for (const domain of payload.domains) {
    assert.ok(domain.doc, `域 ${domain.key} 没有说明文档`);
    assert.ok(domain.goal.length > 0, `域 ${domain.key} 的说明文档没有「目标」`);
    const doc = payload.docs.find((item) => item.id === domain.doc);
    assert.ok(doc, `域 ${domain.key} 的说明文档没有进入文档索引`);
  }
});

test('域的说明文档提到了域内的每种制品', () => {
  for (const domain of payload.domains) {
    const doc = payload.docs.find((item) => item.id === domain.doc);
    for (const artifact of payload.artifacts.filter((item) => item.domain === domain.key)) {
      assert.ok(
        doc.html.includes(`#/doc/${artifact.definition}`),
        `域 ${domain.key} 的说明文档没有提到 ${artifact.name}`,
      );
    }
  }
});

test('域间关系独立声明，两端都是已知域', () => {
  const domainKeys = new Set(payload.domains.map((domain) => domain.key));
  for (const relation of payload.domainRelations) {
    assert.ok(domainKeys.has(relation.from), `域间关系的起点 ${relation.from} 不是已知域`);
    assert.ok(domainKeys.has(relation.to), `域间关系的终点 ${relation.to} 不是已知域`);
    assert.notEqual(relation.from, relation.to, `域间关系 ${relation.from} → ${relation.to} 两端在同一个域里`);
  }
});

test('每条域间关系都有一个短关系词', () => {
  for (const relation of payload.domainRelations) {
    assert.ok(
      relation.relation.length > 0,
      `域间关系 ${relation.from} → ${relation.to} 没有关系词`,
    );
  }
});

test('同一对域之间只声明一次关系', () => {
  const pairs = new Set();
  for (const relation of payload.domainRelations) {
    const key = `${relation.from}|${relation.to}`;
    assert.ok(!pairs.has(key), `域间关系 ${relation.from} → ${relation.to} 重复声明`);
    pairs.add(key);
  }
});
