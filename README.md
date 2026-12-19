# Agent Runtime Manifest

**Working draft 0.1.0** · Manifest version `"0.1"`

An agent lists the operations it needs in `runtime.yaml`. The host lists the operations available to the current profile in `capabilities.yaml`. Compare the two before a task starts to warn about missing capabilities.

The check is advisory. It compares exact IDs without choosing providers, installing tools, changing permissions or blocking the task.

[Read the specification](SPEC.md) · [Agent schema](schemas/runtime.schema.json) · [Environment schema](schemas/capabilities.schema.json) · [Conformance examples](fixtures/cases.json)

## Example

The [Loam example](examples/loam/runtime.yaml) describes a deck advisor that can run local scripts, work with files and look up public sources. Its `runtime.yaml` lists the operations used by the full workflow.

```yaml
version: "0.1"
requires:
  - web.search
  - web.read
  - shell.execute
  - filesystem.read
  - filesystem.write
```

An [offline environment](examples/offline/capabilities.yaml) supplies this `capabilities.yaml`.

```yaml
version: "0.1"
capabilities:
  - shell.execute
  - filesystem.read
  - filesystem.write
```

The checker flags `web.search` and `web.read`. Loam can still analyze a local deck. It can ask for a public excerpt when a task needs a source it cannot retrieve. A [host that provides all five operations](examples/host/capabilities.yaml) passes this check.

## Quickstart

Use Node.js 20 or newer and npm. From the root of this repository or the extracted release, run these commands.

```sh
npm ci --ignore-scripts
node cli.mjs examples/loam/runtime.yaml examples/offline/capabilities.yaml
node cli.mjs examples/loam/runtime.yaml examples/host/capabilities.yaml
npm test
```

The first check reports `missing` with `web.search` and `web.read`. The second reports `ok` with an empty list.

The CLI reads the supplied paths and prints JSON. A compatibility result always exits with code 0. An incorrect argument count exits with code 2. Review `status` and `missing` in the result. The checker never runs an agent.

## Embed the comparison

[check-runtime.mjs](check-runtime.mjs) takes parsed data and has no dependencies.

```js
import { checkRuntime } from './check-runtime.mjs'

const result = checkRuntime(
  { version: '0.1', requires: ['web.search', 'web.read'] },
  { version: '0.1', capabilities: ['web.search'] }
)
console.log(result.status, result.missing) // missing [ 'web.read' ]
```

Pass `undefined` for an absent file and `null` for a failed read or parse. The optional [YAML reader](parse-manifest.mjs) accepts UTF-8 bytes or a string and uses the `yaml` package. It returns a mapping or `null`. The checker validates the mapping.

Run `node conformance.mjs` for the shared cases. To check a local integration, pass a trusted directory containing the two modules as the only argument. The test runner imports those modules as code. Each [fixture](fixtures/cases.json) contains YAML strings, an expected status and the ordered missing IDs. An omitted input represents an absent file.

## License

The specification, examples and reference implementation are available under the [MIT License](LICENSE).
