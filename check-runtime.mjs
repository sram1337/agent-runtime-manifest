// Agent Runtime Manifest reference implementation, working draft 0.1.0.
// Dependency-free. Use undefined for an absent file and null for a parse failure.
const idPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*)+$/;

function problem(value, field) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return 'expected a mapping';
  }
  if (!Object.hasOwn(value, 'version') || value.version !== '0.1') {
    return 'expected version "0.1"';
  }
  if (!Object.hasOwn(value, field) || !Array.isArray(value[field])) {
    return 'expected a list named ' + field;
  }
  if (Object.keys(value).length !== 2) return 'unexpected field';
  const list = value[field];
  if (list.length > 256) return 'too many entries in ' + field;
  const seen = new Set();
  for (const id of list) {
    if (typeof id !== 'string' || id.length > 128 || !idPattern.test(id)) {
      return 'invalid capability ID in ' + field;
    }
    if (seen.has(id)) return 'duplicate capability ID in ' + field;
    seen.add(id);
  }
  return null;
}

function result(status, warning, missing = []) {
  return { status, missing, warnings: warning ? [warning] : [] };
}

export function checkRuntime(agent, host) {
  if (agent === undefined) return result('undeclared');
  const agentError = problem(agent, 'requires');
  if (agentError) return result('invalid', 'Invalid runtime.yaml (' + agentError + ').');
  if (host === undefined) return result('unknown', 'Environment capabilities are unknown.');
  const hostError = problem(host, 'capabilities');
  if (hostError) return result('invalid', 'Invalid capabilities.yaml (' + hostError + ').');

  const available = new Set(host.capabilities);
  const missing = agent.requires.filter(id => !available.has(id));
  if (!missing.length) return result('ok');
  return result('missing', 'Missing capabilities: ' + missing.join(', ') + '.', missing);
}
