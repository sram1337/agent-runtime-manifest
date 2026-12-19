// Agent Runtime Manifest reference YAML reader, working draft 0.1.0.
import { isAlias, isMap, isScalar, parseDocument, visit } from 'yaml';

export const MAX_MANIFEST_BYTES = 65536;

// Strings are already decoded. Prefer bytes when reading files for strict UTF-8.
export function parseManifest(source) {
  try {
    if (typeof source === 'string') {
      if (source.length > MAX_MANIFEST_BYTES) return null;
      source = new TextEncoder().encode(source);
    }
    if (!(source instanceof Uint8Array) || source.byteLength > MAX_MANIFEST_BYTES) return null;
    const text = new TextDecoder('utf-8', { fatal: true }).decode(source);
    const doc = parseDocument(text, {
      version: '1.2', schema: 'core', strict: true, uniqueKeys: true,
      merge: false, resolveKnownTags: false, prettyErrors: false
    });
    if (doc.errors.length || doc.warnings.length || !isMap(doc.contents)) return null;
    if (doc.directives.yaml.version !== '1.2') return null;
    if (doc.contents.items.some(({ key }) => !isScalar(key) || typeof key.value !== 'string')) return null;
    let unsafe = false;
    visit(doc, (_, node) => {
      if (node && (isAlias(node) || node.anchor || node.tag)) {
        unsafe = true;
        return visit.BREAK;
      }
    });
    return unsafe ? null : doc.toJS({ maxAliasCount: 0 });
  } catch {
    return null;
  }
}
