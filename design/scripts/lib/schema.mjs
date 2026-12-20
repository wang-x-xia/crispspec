/**
 * The graph database schema.
 *
 * `design/schema/` holds the machine-readable definition of the graph:
 *
 *   system.yaml    meta + shared value types
 *   domains.yaml   the horizontal cut — what a family of nodes cares about
 *   nodes/*.yaml   the node types — one file per domain
 *   edges.yaml     the edge types — what connects what, and in which direction
 *   domain-relations.yaml  what happens between two domains — in prose
 *
 * This module loads those files, normalises them into plain data and
 * checks that they hold together.  Everything it reports as a problem
 * makes the build fail.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import YAML from 'yaml';

import {
  DOMAINS_FILE,
  DOMAIN_RELATIONS_FILE,
  EDGES_FILE,
  NODES_ROOT,
  SCHEMA_ROOT,
  SYSTEM_FILE,
} from './paths.mjs';

/** The base types a field may have. */
const BASE_TYPES = new Set([
  'string',
  'number',
  'integer',
  'boolean',
  'datetime',
  'duration',
  'enum',
  'any',
  'ref',
  'map',
  'object',
]);

/** Read a YAML file. */
function readYaml(file) {
  return YAML.parse(readFileSync(file, 'utf8')) ?? {};
}

/** Normalise a field definition. */
function readField(raw, where, fail) {
  if (!raw || typeof raw !== 'object') {
    fail(`${where}：字段定义不是对象`);
    return null;
  }
  const name = raw.name === undefined ? '' : String(raw.name);
  if (!name) {
    fail(`${where}：有字段没有名字`);
    return null;
  }
  return {
    name,
    type: raw.type === undefined ? 'string' : String(raw.type),
    constraint: raw.constraint === undefined ? '' : String(raw.constraint),
    desc: raw.desc === undefined ? '' : String(raw.desc),
  };
}

/** Normalise an enum table — either a list of values or a value → meaning map. */
function readEnum(name, raw) {
  const values = [];
  if (Array.isArray(raw)) {
    for (const value of raw) values.push({ value: String(value), meaning: '' });
  } else if (raw && typeof raw === 'object') {
    for (const [value, meaning] of Object.entries(raw)) {
      values.push({ value, meaning: meaning === undefined ? '' : String(meaning) });
    }
  }
  return { name, values };
}

/** Normalise a sub-structure — a named list of fields. */
function readStruct(raw, where, fail) {
  if (!raw || typeof raw !== 'object') {
    fail(`${where}：子结构定义不是对象`);
    return null;
  }
  const name = raw.name === undefined ? '子结构' : String(raw.name);
  const fields = (raw.fields ?? []).map((field) => readField(field, `${where} · ${name}`, fail));
  return {
    name,
    desc: raw.desc === undefined ? '' : String(raw.desc),
    fields: fields.filter(Boolean),
  };
}

/** Normalise a node type. */
function readNode(raw, where, fail) {
  if (!raw || typeof raw !== 'object') {
    fail(`${where}：节点定义不是对象`);
    return null;
  }
  const type = raw.type === undefined ? '' : String(raw.type);
  if (!type) {
    fail(`${where}：节点没有类型键`);
    return null;
  }
  const id = raw.id ?? {};
  const fields = (raw.fields ?? []).map((field) => readField(field, `节点 ${type}`, fail));
  const enums = Object.entries(raw.enums ?? {}).map(([name, value]) => readEnum(name, value));
  const structs = Object.entries(raw.structs ?? {}).map(([name, value]) =>
    readStruct({ ...value, name }, `节点 ${type}`, fail),
  );

  return {
    type,
    name: raw.name === undefined ? type : String(raw.name),
    domain: raw.domain === undefined ? '' : String(raw.domain),
    prefix: id.prefix === undefined ? '' : String(id.prefix),
    pattern: id.pattern === undefined ? '' : String(id.pattern),
    doc: raw.doc === undefined ? '' : String(raw.doc),
    purpose: raw.purpose === undefined ? '' : String(raw.purpose),
    fields: fields.filter(Boolean),
    enums,
    structs: structs.filter(Boolean),
  };
}

/** Normalise an edge type. */
function readEdge(raw, where, fail) {
  if (!raw || typeof raw !== 'object') {
    fail(`${where}：边定义不是对象`);
    return null;
  }
  const name = raw.name === undefined ? '' : String(raw.name);
  if (!name) {
    fail(`${where}：边没有关系名`);
    return null;
  }
  const direction = raw.direction === undefined ? 'one-way' : String(raw.direction);
  if (direction !== 'one-way' && direction !== 'two-way') {
    fail(`边 ${name}：direction 只能是 one-way 或 two-way`);
  }

  // 端点：要么用 pairs 显式列出，要么用 from / to 声明一个笛卡尔积。
  const pairs = [];
  if (Array.isArray(raw.pairs)) {
    for (const pair of raw.pairs) {
      if (!pair || typeof pair !== 'object') {
        fail(`边 ${name}：端点对不是对象`);
        continue;
      }
      pairs.push({
        from: String(pair.from ?? ''),
        to: String(pair.to ?? ''),
        direction: pair.direction === undefined ? direction : String(pair.direction),
      });
    }
  } else {
    const froms = raw.from === undefined ? [] : [].concat(raw.from).map(String);
    const tos = raw.to === undefined ? [] : [].concat(raw.to).map(String);
    for (const from of froms) {
      for (const to of tos) pairs.push({ from, to, direction });
    }
  }

  const fields = (raw.fields ?? []).map((field) => readField(field, `边 ${name}`, fail));

  return {
    name,
    direction,
    cardinality: raw.cardinality === undefined ? '' : String(raw.cardinality),
    meaning: raw.meaning === undefined ? '' : String(raw.meaning),
    fields: fields.filter(Boolean),
    pairs,
  };
}

/**
 * Load the whole schema.
 *
 * Returns the normalised schema together with every inconsistency found
 * on the way — the caller turns them into build failures.
 */
export function loadSchema() {
  const problems = [];
  const fail = (message) => problems.push(message);

  const system = readYaml(SYSTEM_FILE);
  const domainFile = readYaml(DOMAINS_FILE);
  const edgeFile = readYaml(EDGES_FILE);
  const domainRelationFile = readYaml(DOMAIN_RELATIONS_FILE);

  const domains = Object.entries(domainFile.domains ?? {}).map(([key, value]) => ({
    key,
    label: value?.label ?? key,
    question: value?.question ?? '',
    color: value?.color ?? '#64748b',
    doc: value?.doc === undefined ? '' : String(value.doc),
  }));

  const sharedTypes = Object.entries(system.types ?? {}).map(([name, value]) => ({
    name,
    desc: value?.desc ?? '',
    fields: (value?.fields ?? []).map((field) => readField(field, `共享类型 ${name}`, fail)).filter(Boolean),
  }));

  // ── Nodes ──────────────────────────────────────────────────────────
  const nodes = [];
  const nodeFiles = readdirSync(NODES_ROOT)
    .filter((file) => file.endsWith('.yaml'))
    .sort();
  for (const file of nodeFiles) {
    const parsed = readYaml(join(NODES_ROOT, file));
    for (const raw of parsed.nodes ?? []) {
      const node = readNode(raw, `schema/nodes/${file}`, fail);
      if (node) nodes.push(node);
    }
  }

  const nodeByType = new Map();
  for (const node of nodes) {
    if (nodeByType.has(node.type)) {
      fail(`节点类型 ${node.type} 重复声明`);
      continue;
    }
    nodeByType.set(node.type, node);
  }

  // ── Edges ──────────────────────────────────────────────────────────
  const edges = [];
  for (const raw of edgeFile.edges ?? []) {
    const edge = readEdge(raw, 'schema/edges.yaml', fail);
    if (!edge) continue;
    if (edges.some((item) => item.name === edge.name)) {
      fail(`关系类型 ${edge.name} 重复声明`);
      continue;
    }
    edges.push(edge);
  }

  // ── Consistency ────────────────────────────────────────────────────
  const domainKeys = new Set(domains.map((domain) => domain.key));
  const sharedTypeNames = new Set(sharedTypes.map((type) => type.name));

  // ── Domain relations ───────────────────────────────────────────────
  // 域之间的关系是描述性的：起点、终点，加一条短关系（一个动词）。
  // 读作「起点域 -关系-> 终点域」。
  // 它与制品级的关系边各自独立声明，不互相派生。
  const domainRelations = [];
  for (const raw of domainRelationFile.relations ?? []) {
    const from = raw?.from === undefined ? '' : String(raw.from);
    const to = raw?.to === undefined ? '' : String(raw.to);
    const relation = raw?.relation === undefined ? '' : String(raw.relation);
    if (!from || !to) {
      fail('域关系缺少起点或终点');
      continue;
    }
    if (!relation) {
      fail(`域关系 ${from} → ${to} 没有关系词`);
      continue;
    }
    domainRelations.push({ from, to, relation });
  }
  for (const relation of domainRelations) {
    if (!domainKeys.has(relation.from)) {
      fail(`域关系 ${relation.from} → ${relation.to} 的起点不是已知域`);
    }
    if (!domainKeys.has(relation.to)) {
      fail(`域关系 ${relation.from} → ${relation.to} 的终点不是已知域`);
    }
    if (relation.from === relation.to) {
      fail(`域关系 ${relation.from} → ${relation.to} 的两端在同一个域里`);
    }
  }
  const domainRelationPairs = new Set();
  for (const relation of domainRelations) {
    const key = `${relation.from}|${relation.to}`;
    if (domainRelationPairs.has(key)) {
      fail(`域关系 ${relation.from} → ${relation.to} 重复声明`);
      continue;
    }
    domainRelationPairs.add(key);
  }

  for (const domain of domains) {
    if (!domain.doc) {
      fail(`域 ${domain.key} 缺少说明文档（doc）`);
    }
  }

  for (const node of nodes) {
    // 节点可以不写 domain——跨域的容器（如 Module）不属于任何域。
    if (node.domain && !domainKeys.has(node.domain)) {
      fail(`节点 ${node.type} 属于未知域 ${node.domain}`);
    }
    if (!node.purpose) {
      fail(`节点 ${node.type} 缺少 purpose（用途）`);
    }
    if (!node.prefix || !node.pattern) {
      fail(`节点 ${node.type} 缺少 ID 前缀或 ID 模式`);
    }
    if (!node.doc) {
      fail(`节点 ${node.type} 缺少说明文档（doc）`);
    }

    const names = new Set();
    for (const field of node.fields) {
      if (names.has(field.name)) fail(`节点 ${node.type} 的字段 ${field.name} 重复`);
      names.add(field.name);
      checkFieldType(field, node, sharedTypeNames, fail);
    }

    // `id` 字段的约束必须与节点自己的 ID 模式一致——它们说的是同一件事。
    const idField = node.fields.find((field) => field.name === 'id');
    if (!idField) {
      fail(`节点 ${node.type} 没有 id 字段`);
    } else if (idField.constraint !== node.pattern) {
      fail(
        `节点 ${node.type} 的 id 字段约束（${idField.constraint}）` +
          `与 ID 模式（${node.pattern}）不一致`,
      );
    }

    for (const struct of node.structs) {
      const structNames = new Set();
      for (const field of struct.fields) {
        if (structNames.has(field.name)) {
          fail(`节点 ${node.type} 的子结构 ${struct.name} 里字段 ${field.name} 重复`);
        }
        structNames.add(field.name);
        checkFieldType(field, node, sharedTypeNames, fail);
      }
    }

    for (const enumTable of node.enums) {
      const values = new Set();
      for (const entry of enumTable.values) {
        if (values.has(entry.value)) {
          fail(`节点 ${node.type} 的枚举 ${enumTable.name} 里 ${entry.value} 重复`);
        }
        values.add(entry.value);
      }
    }

    // 关系是外置的：字段表只描述这件制品自己的数据。
    // 一个指向别的制品的引用字段，是「边」的第二份副本——两份会漂移。
    const own = [...node.fields, ...node.structs.flatMap((struct) => struct.fields)];
    for (const field of own) {
      if (field.type !== 'ref') continue;
      for (const other of nodes) {
        if (other.type === node.type) continue;
        if (!field.constraint.includes(`${other.prefix}-`)) continue;
        fail(
          `节点 ${node.type} 的字段 ${field.name} 指向 ${other.name}（${other.prefix}-…）——` +
            '关系写在 edges.yaml 里，字段只描述制品自己的数据',
        );
      }
    }
  }

  for (const edge of edges) {
    if (!edge.meaning) {
      fail(`关系 ${edge.name} 没有说明（meaning）`);
    }
    if (edge.pairs.length === 0) {
      fail(`关系 ${edge.name} 没有声明任何端点`);
    }
    for (const pair of edge.pairs) {
      if (!nodeByType.has(pair.from)) {
        fail(`关系 ${edge.name} 的起点 ${pair.from} 不是已知节点类型`);
      }
      if (!nodeByType.has(pair.to)) {
        fail(`关系 ${edge.name} 的终点 ${pair.to} 不是已知节点类型`);
      }
      if (pair.direction !== 'one-way' && pair.direction !== 'two-way') {
        fail(`关系 ${edge.name} 的方向只能是 one-way 或 two-way`);
      }
    }
  }

  // 同一对节点之间只能有一个关系名——归属（CONTAINS）除外。
  // 两个名字说同一件事，图就没法读了。
  const pairs = new Map();
  for (const edge of edges) {
    for (const pair of edge.pairs) {
      const key = [pair.from, pair.to].sort().join('|');
      const relations = pairs.get(key) ?? new Set();
      relations.add(edge.name);
      pairs.set(key, relations);
    }
  }
  for (const [key, relations] of pairs) {
    if (relations.size <= 1) continue;
    if (relations.has('CONTAINS')) continue;
    const [from, to] = key.split('|');
    fail(
      `节点 ${from} 与 ${to} 之间有多个关系名 [${[...relations].join(', ')}]——` +
        '同一事实只能有一个关系名（归属用 CONTAINS 除外）',
    );
  }

  return {
    meta: system.meta ?? {},
    types: sharedTypes,
    domains,
    domainRelations,
    nodes,
    nodeByType,
    edges,
    edgeByName: new Map(edges.map((edge) => [edge.name, edge])),
    problems,
  };
}

/** Check that a field refers to a type we know about. */
function checkFieldType(field, node, sharedTypeNames, fail) {
  // "list<string>" → string；"string | null" → string
  const inner = field.type.replace(/^list</, '').replace(/>$/, '');
  const names = inner
    .split('|')
    .map((name) => name.trim())
    .filter((name) => name && name !== 'null');
  for (const name of names) {
    if (BASE_TYPES.has(name)) continue;
    if (sharedTypeNames.has(name)) continue;
    if (node.structs.some((struct) => struct.name === name)) continue;
    fail(`节点 ${node.type} 的字段 ${field.name} 引用了未知类型 ${field.type}`);
  }
}

/** The schema root — used by the docs to link at the schema files. */
export const SCHEMA_DIR = SCHEMA_ROOT;
