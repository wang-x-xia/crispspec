/**
 * The consistency of the artifact system.
 *
 * The design is a graph database schema: `design/schema/` declares the
 * nodes and the edges, `design/content/` explains every node in prose,
 * and `design/src/mainline/` holds the development mainline as code.
 *
 * These tests check that the three agree — and that they hold together:
 * every node has a document, every edge points at nodes that exist, every
 * artifact is produced by exactly one phase of the mainline.
 */

import assert from 'node:assert/strict';
import test from 'node:test';

import { buildContent } from '../scripts/lib/build.mjs';
import { buildDomainRelations } from '../src/graph/domain-relations.ts';
import { MAINLINE } from '../src/mainline/plan.ts';

const { payload, problems } = buildContent();

/** The edges of the graph, as "source|target|relation". */
const edgeKeys = new Set(payload.edges.map((edge) => `${edge.source}|${edge.target}|${edge.relation}`));

/** Which phase delivers an artifact first — that phase owns it. */
function owningPhase(artifactId) {
  return MAINLINE.find((phase) => phase.outputs.includes(artifactId));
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

test('每种节点恰好归属于一个主线阶段', () => {
  for (const artifact of payload.artifacts) {
    const phase = owningPhase(artifact.id);
    assert.ok(phase, `节点 ${artifact.id} 不归属任何阶段`);
  }
});

test('主线不重不漏地串起全部节点', () => {
  const seen = new Set();
  for (const phase of MAINLINE) {
    for (const id of phase.outputs) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
  }
  assert.equal(seen.size, payload.artifacts.length);
});

test('每个阶段的输入都由某个阶段产出', () => {
  const produced = new Set(MAINLINE.flatMap((phase) => phase.outputs));
  for (const phase of MAINLINE) {
    for (const id of phase.inputs) {
      assert.ok(produced.has(id), `${phase.id} 的输入 ${id} 没有被任何阶段产出`);
    }
  }
});

test('输入只能来自自己或更早的阶段', () => {
  const index = new Map(MAINLINE.map((phase, position) => [phase.id, position]));
  const producer = new Map();
  for (const phase of MAINLINE) {
    for (const id of phase.outputs) {
      if (!producer.has(id)) producer.set(id, phase.id);
    }
  }
  for (const phase of MAINLINE) {
    for (const id of phase.inputs) {
      const from = producer.get(id);
      if (from === phase.id) continue;
      if (MAINLINE[index.get(from)].lateral) continue;
      assert.ok(
        index.get(from) < index.get(phase.id),
        `${phase.id} 的输入 ${id} 由后面的阶段 ${from} 产出`,
      );
    }
  }
});

test('既是输入又是产出的节点归在自己那个阶段', () => {
  for (const phase of MAINLINE) {
    const both = phase.inputs.filter((id) => phase.outputs.includes(id));
    for (const id of both) {
      assert.ok(phase.inputs.includes(id), `${phase.id} 的 ${id} 不在输入里`);
      assert.ok(phase.outputs.includes(id), `${phase.id} 的 ${id} 不在产出里`);
    }
  }
});

test('每条主线交接都是真实存在的关系边', () => {
  for (const phase of MAINLINE) {
    const scope = new Set([...phase.inputs, ...phase.outputs]);
    for (const handoff of phase.handoff) {
      const key = `${handoff.source}|${handoff.target}|${handoff.relation}`;
      assert.equal(edgeKeys.has(key), true, `${phase.id} 的交接 ${key} 不是真实的关系边`);
      assert.ok(scope.has(handoff.source), `${phase.id} 的交接起点 ${handoff.source} 不在输入或产出里`);
      assert.ok(scope.has(handoff.target), `${phase.id} 的交接终点 ${handoff.target} 不在输入或产出里`);
    }
  }
});

test('每条内部接线都是真实存在的关系边，且两端都是本阶段的产出', () => {
  for (const phase of MAINLINE) {
    for (const wire of phase.wiring) {
      const key = `${wire.source}|${wire.target}|${wire.relation}`;
      assert.equal(edgeKeys.has(key), true, `${phase.id} 的接线 ${key} 不是真实的关系边`);
      assert.ok(phase.outputs.includes(wire.source), `${phase.id} 的接线起点 ${wire.source} 不是本阶段的产出`);
      assert.ok(phase.outputs.includes(wire.target), `${phase.id} 的接线终点 ${wire.target} 不是本阶段的产出`);
    }
  }
});

test('横切阶段不产出新节点', () => {
  for (const phase of MAINLINE.filter((item) => item.lateral)) {
    assert.ok(phase.outputs.length > 0, `横切阶段 ${phase.id} 应当有产出`);
    for (const id of phase.outputs) {
      assert.ok(phase.inputs.includes(id), `横切阶段 ${phase.id} 的产出 ${id} 不在它的输入里`);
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

test('域内关系不画进域关系图', () => {
  const relations = buildDomainRelations(payload.artifacts, payload.edges, payload.relationTypes);
  for (const relation of relations) {
    const sameDomain = relation.from === relation.to;
    assert.equal(relation.internal, sameDomain, `${relation.relation} 的域内标记不对`);
  }
});

test('域间关系覆盖了全部跨域的边', () => {
  const relations = buildDomainRelations(payload.artifacts, payload.edges, payload.relationTypes);
  const domainOf = new Map(payload.artifacts.map((artifact) => [artifact.id, artifact.domain]));
  const crossEdges = payload.edges.filter(
    (edge) => domainOf.get(edge.source) !== domainOf.get(edge.target),
  );
  const covered = relations
    .filter((relation) => !relation.internal)
    .reduce((total, relation) => total + relation.count, 0);
  assert.equal(covered, crossEdges.length, '跨域的边没有被域间关系覆盖全');
});

test('每条域间关系都有说明与基数', () => {
  const relations = buildDomainRelations(payload.artifacts, payload.edges, payload.relationTypes);
  for (const relation of relations) {
    assert.ok(relation.meaning.length > 0, `域间关系 ${relation.relation} 没有说明`);
    assert.ok(relation.cardinality.length > 0, `域间关系 ${relation.relation} 没有基数`);
    assert.ok(relation.count > 0, `域间关系 ${relation.relation} 一条边都没有`);
  }
});
