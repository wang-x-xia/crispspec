/**
 * Compile the design into the JSON the frontend consumes.
 *
 * Sources of truth:
 *   schema/            the graph database schema — nodes, edges, domains
 *   content/           the prose — one document per node, plus the overviews
 *
 * Everything the frontend shows — the graph, the field tables, the
 * documents — is derived from those two sources.  There is no second,
 * hand-maintained copy of anything.
 *
 * The development mainline is *not* here: it is expressed by the frontend
 * component in `src/mainline/`, where it can evolve freely.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import YAML from 'yaml';

import { CONTENT_ROOT, OUTPUT_FILE, PROJECT_ROOT } from './paths.mjs';
import { loadSchema } from './schema.mjs';
import {
  createLinkResolver,
  documentHeadings,
  documentTitle,
  extractMermaid,
  renderMarkdown,
  toPosix,
} from './render.mjs';
import { goalParagraph, hasHeading, instanceBlocks } from './parse.mjs';

export { OUTPUT_FILE, PROJECT_ROOT };

/** 不属于任何域的制品（跨域容器）在界面上的标签。 */
export const CROSS_DOMAIN_LABEL = '跨域容器';

/** Collect every markdown file below `directory`. */
function collectDocs(directory, base = CONTENT_ROOT) {
  const docs = [];
  const entries = readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      docs.push(...collectDocs(full, base));
    } else if (entry.name.endsWith('.md')) {
      const file = toPosix(relative(base, full));
      docs.push({ id: file.replace(/\.md$/, ''), file, path: full });
    }
  }
  return docs;
}

/** Build the payload and report every inconsistency found on the way. */
export function buildContent() {
  const problems = [];
  const warnings = [];
  const fail = (message) => problems.push(message);
  const warn = (message) => warnings.push(message);

  const schema = loadSchema();
  for (const problem of schema.problems) fail(problem);

  const domainByKey = new Map(schema.domains.map((domain) => [domain.key, domain]));

  // ── Documents ──────────────────────────────────────────────────────
  const docs = collectDocs(CONTENT_ROOT);
  const docsById = new Map(docs.map((doc) => [doc.id, doc]));
  for (const doc of docs) {
    doc.text = readFileSync(doc.path, 'utf8');
    doc.title = documentTitle(doc.text);
    doc.headings = documentHeadings(doc.text);
    doc.group = doc.id.includes('/') ? doc.id.split('/')[0] : 'overview';
  }

  // ── Nodes ──────────────────────────────────────────────────────────
  const artifacts = [];
  for (const node of schema.nodes) {
    const docId = node.doc.replace(/\.md$/, '');
    const doc = docsById.get(docId);
    if (!doc) {
      fail(`节点 ${node.type} 的说明文档不存在：${node.doc}`);
      continue;
    }
    if (docId !== node.type && !docId.endsWith(`/${node.type}`)) {
      warn(`节点 ${node.type} 的说明文档 ${node.doc} 与类型键不同名`);
    }

    // 说明文档只讲来龙去脉——形状在 schema 里，文档里不该再抄一遍。
    for (const heading of ['字段定义', '子结构定义', '关联']) {
      if (hasHeading(doc.text, heading)) {
        fail(`说明文档 ${node.doc} 里还有「${heading}」——结构化定义只写在 schema/ 里`);
      }
    }

    // 文档里暂时没有样例；将来写了样例（标成 `yaml instance`），
    // 这里会核对它是不是符合 schema。
    for (const block of instanceBlocks(doc.text)) {
      let parsed;
      try {
        parsed = YAML.parse(block);
      } catch (error) {
        fail(`说明文档 ${node.doc} 里的样例不是合法 YAML：${error.message}`);
        continue;
      }
      if (!parsed || typeof parsed !== 'object') continue;
      const known = new Set(node.fields.map((field) => field.name));
      for (const key of Object.keys(parsed)) {
        if (known.has(key)) continue;
        fail(`说明文档 ${node.doc} 的样例里有字段 ${key}——${node.type} 没有这个字段`);
      }
      if (!known.has('id')) continue;
      if (typeof parsed.id !== 'string' || !parsed.id.startsWith(`${node.prefix}-`)) {
        fail(`说明文档 ${node.doc} 的样例 ID 不是 ${node.prefix}-… 形式`);
      }
    }

    artifacts.push({
      id: node.type,
      name: node.name,
      prefix: node.prefix,
      idPattern: node.pattern,
      domain: node.domain,
      domainLabel: domainByKey.get(node.domain)?.label ?? (node.domain || CROSS_DOMAIN_LABEL),
      definition: docId,
      definitionFile: node.doc,
      purpose: node.purpose,
      goal: goalParagraph(doc.text),
      fields: node.fields,
      enums: node.enums,
      structs: node.structs,
      outgoing: [],
      incoming: [],
      // 主线在前端组件里，归属由它算出来——这里先留空。
      phase: null,
      lateral: false,
    });
  }

  const artifactById = new Map(artifacts.map((artifact) => [artifact.id, artifact]));

  // ── Domains ────────────────────────────────────────────────────────
  // 每个域一份说明文档：它为什么这样切、边界在哪、里面有哪些制品。
  const domains = schema.domains.map((domain) => {
    const docId = domain.doc.replace(/\.md$/, '');
    const doc = docsById.get(docId);
    if (!doc) {
      fail(`域 ${domain.key} 的说明文档不存在：${domain.doc}`);
      return { ...domain, doc: docId, definitionFile: domain.doc, goal: '' };
    }

    // 与节点的说明文档一样：结构化定义只写在 schema/ 里。
    for (const heading of ['字段定义', '子结构定义', '关联']) {
      if (hasHeading(doc.text, heading)) {
        fail(`域 ${domain.key} 的说明文档 ${domain.doc} 里还有「${heading}」——结构化定义只写在 schema/ 里`);
      }
    }

    const goal = goalParagraph(doc.text);
    if (!goal) {
      fail(`域 ${domain.key} 的说明文档 ${domain.doc} 没有「目标」`);
    }

    // 域文档必须把域内的每种制品都点到——不然它就漏了自己的内容。
    const linked = linkedDocs(doc, docsById);
    for (const artifact of artifacts.filter((item) => item.domain === domain.key)) {
      if (!linked.has(artifact.definition)) {
        fail(`域 ${domain.key} 的说明文档 ${domain.doc} 没有提到制品 ${artifact.name}`);
      }
    }

    return {
      ...domain,
      doc: docId,
      definitionFile: domain.doc,
      goal,
    };
  });

  // ── Edges ──────────────────────────────────────────────────────────
  const edges = [];
  const edgeIndex = new Map();

  for (const edge of schema.edges) {
    for (const pair of edge.pairs) {
      if (!artifactById.has(pair.from) || !artifactById.has(pair.to)) continue;
      const key = `${pair.from}|${pair.to}|${edge.name}`;
      const existing = edgeIndex.get(key);
      if (existing) {
        if (pair.direction === 'two-way') existing.bidirectional = true;
        continue;
      }
      const record = {
        source: pair.from,
        target: pair.to,
        relation: edge.name,
        bidirectional: pair.direction === 'two-way',
        origin: 'schema/edges.yaml',
      };
      edgeIndex.set(key, record);
      edges.push(record);
    }
  }

  for (const edge of edges) {
    const source = artifactById.get(edge.source);
    const target = artifactById.get(edge.target);
    if (!source || !target) continue;
    source.outgoing.push({ relation: edge.relation, target: edge.target, origin: edge.origin });
    target.incoming.push({ relation: edge.relation, source: edge.source, origin: edge.origin });
  }

  // ── Relation types ─────────────────────────────────────────────────
  const relationTypes = schema.edges
    .map((edge) => {
      const count = edges.filter((item) => item.relation === edge.name).length;
      return {
        name: edge.name,
        count,
        meaning: edge.meaning,
        cardinality: edge.cardinality,
        direction: edge.direction,
        fields: edge.fields,
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // ── Rendered documents ─────────────────────────────────────────────
  const rendered = [];
  for (const doc of docs) {
    const { markdown, diagrams } = extractMermaid(doc.text);
    const resolveLink = createLinkResolver({
      docId: doc.id,
      docs: new Set(docsById.keys()),
    });
    const html = renderMarkdown(markdown, resolveLink);
    checkLinks(doc, html, problems);
    rendered.push({
      id: doc.id,
      title: doc.title,
      group: doc.group,
      file: doc.file,
      html,
      headings: doc.headings,
      mermaid: diagrams,
    });
  }

  return {
    payload: {
      meta: schema.meta,
      types: schema.types,
      domains,
      domainRelations: schema.domainRelations,
      artifacts,
      edges,
      relationTypes,
      docs: rendered,
      stats: {
        artifacts: artifacts.length,
        edges: edges.length,
        relations: relationTypes.length,
        domains: schema.domains.length,
        docs: rendered.length,
        fields: artifacts.reduce((total, artifact) => total + artifact.fields.length, 0),
        types: schema.types.length,
      },
    },
    problems,
    warnings,
  };
}

/** Report links that point nowhere. */
function checkLinks(doc, html, problems) {
  for (const match of html.matchAll(/<span class="link-dead" title="([^"]*)"/g)) {
    problems.push(`${doc.file}：链接失效——${match[1]}`);
  }
}

/**
 * The documents a document links to.
 *
 * Only the links that point at another document count — a link to a
 * schema file or to a route of the app is not a document link.
 */
function linkedDocs(doc, docsById) {
  const resolveLink = createLinkResolver({
    docId: doc.id,
    docs: new Set(docsById.keys()),
  });
  const ids = new Set();
  const pattern = /\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  for (const match of doc.text.matchAll(pattern)) {
    const target = resolveLink(match[2]);
    if (target.kind !== 'internal') continue;
    if (!target.href.startsWith('#/doc/')) continue;
    ids.add(target.href.slice('#/doc/'.length).split('#')[0]);
  }
  return ids;
}
