/**
 * Helpers for reading the design documents.
 *
 * The documents are prose now: they explain where a node comes from and
 * why it looks the way it does.  The *shape* of every node lives in
 * `design/schema/`, so there is much less to parse here — but two things
 * still matter:
 *
 *   goalParagraph   the opening paragraph of `## 目标` — the one-liner
 *                   the UI shows next to the artifact
 *   instanceBlocks  the YAML blocks marked as instances — they must
 *                   stay in sync with the schema
 *
 * The documents currently carry no samples at all: how a field is
 * written is still moving, so it lives out of the prose for now.
 * When samples come back, they are fenced as ```` ```yaml instance ````
 * and the build checks every key of them against the schema.
 */

/** Heading that introduces the goal paragraph. */
export const GOAL_HEADING = '目标';

/**
 * Return the body of the `## <heading>` section of `text`.
 *
 * Headings are matched by containment so that numbered variants
 * (`## 一、七个核心映射位置`) are found as well.
 */
export function section(text, heading) {
  const lines = text.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.startsWith('## ') || !line.includes(heading)) continue;
    const body = [];
    for (let follow = index + 1; follow < lines.length; follow += 1) {
      if (lines[follow].startsWith('## ')) break;
      body.push(lines[follow]);
    }
    return body.join('\n');
  }
  return '';
}

/**
 * Does the document have a section with exactly this heading?
 *
 * The heading must match exactly — `## 字段定义格式` is prose about
 * fields, `## 字段定义` is a table of them.
 */
export function hasHeading(text, heading) {
  return text.split('\n').some((line) => line.trim() === `## ${heading}`);
}

/** Strip the markdown decoration of a table cell. */
export function clean(cell) {
  return cell
    .replace(/\[([^\]]*)\]\(([^)]*)\)/g, '$1')
    .replace(/`/g, '')
    .replace(/\*\*/g, '')
    .trim();
}

/**
 * The opening paragraph of `## 目标`.
 *
 * It is the prose version of the node's purpose: what the artifact is
 * for and where it came from.
 */
export function goalParagraph(text) {
  const body = section(text, GOAL_HEADING);
  const paragraphs = body
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#') && !line.startsWith('|') && !line.startsWith('---'));
  return clean(paragraphs.join(' '));
}

/**
 * The YAML blocks that claim to be an instance of the node.
 *
 * They are fenced as ```` ```yaml instance ```` — the build checks that
 * every key of such a block is a field of the node, so an example can
 * never drift away from the schema.
 */
export function instanceBlocks(text) {
  const blocks = [];
  const pattern = /```yaml\s+instance[^\n]*\n([\s\S]*?)```/g;
  for (const match of text.matchAll(pattern)) blocks.push(match[1]);
  return blocks;
}
