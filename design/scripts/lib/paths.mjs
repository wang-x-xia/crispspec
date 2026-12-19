/**
 * Where things live.
 *
 * The design project has two halves:
 *
 *   schema/   the graph database schema — nodes, edges, domains (YAML)
 *   content/  the prose — one document per node, plus the overview documents
 */

import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/** The root of the design project. */
export const PROJECT_ROOT = resolve(HERE, '..', '..');

/** The schema of the graph database. */
export const SCHEMA_ROOT = join(PROJECT_ROOT, 'schema');
/** The node types, one file per domain. */
export const NODES_ROOT = join(SCHEMA_ROOT, 'nodes');
/** The edge types. */
export const EDGES_FILE = join(SCHEMA_ROOT, 'edges.yaml');
/** The domains. */
export const DOMAINS_FILE = join(SCHEMA_ROOT, 'domains.yaml');
/** The relations between the domains — descriptive, independent of the artifact edges. */
export const DOMAIN_RELATIONS_FILE = join(SCHEMA_ROOT, 'domain-relations.yaml');
/** The system-wide definitions (meta + shared value types). */
export const SYSTEM_FILE = join(SCHEMA_ROOT, 'system.yaml');

/** The directory holding the design documents. */
export const CONTENT_ROOT = join(PROJECT_ROOT, 'content');

/** The JSON the frontend consumes. */
export const OUTPUT_FILE = join(PROJECT_ROOT, 'src', 'generated', 'content.json');
