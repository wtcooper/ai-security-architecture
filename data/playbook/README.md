# Enable as a playbook

Enable, on every pattern, reads as a playbook in three steps:

1. **Choose.** On a pattern the organisation builds (cloud and on-premises): the platform, then
   one best-practice way to deploy it there, and fall-backs only for when that product or
   capability isn't available. On one it buys: the device, where the steps differ by device
   (endpoint), then the product.
2. **Build (or set up) the components**, in the order you do it. Each component is a numbered list
   of steps, with every catalogue setting under the step that puts it in place.
3. **Set up the enterprise controls**: the shared services and processes, as steps too.

The controls and settings themselves come from the catalogue (`data/reference`, `data/clouds`,
`data/tooling`), exactly as before. This folder adds only how to build: the steps, the order and
the commands. `scripts/lib/playbook.ts` checks every file at build time, and the build fails on any
rule below.

## Files

- `enterprise.yaml`: the shared services of step 3 (`services`), in the order they are set up, and
  the `standards` a step may name.
- `<patternId>.yaml`: one per pattern, named for it. Everything in it is optional; a pattern with no
  file still has a playbook, with its components in data-flow order, their settings, and the
  vendor's quickstarts leading.

## A pattern's file

```yaml
pattern: archSelfHostedInference
verified: "2026-12-21"          # the day the steps were checked against the vendor pages
targets:                        # cloud patterns: per platform, the best practice first
  cloudGcp:
    - host: agentPlatformEndpoints   # a hosting option of the mapping, or null for the mapping itself
      label: Agent Platform endpoint (Vertex AI)
      line: Google runs serving ...  # who runs what, one line
    - host: null
      label: GKE with vLLM
      line: You run vLLM on GKE ...
      ifNot: Agent Platform endpoints   # required on a fall-back: what you'd be missing to land here
devices:                        # endpoint patterns: the devices to choose from, the recommended first
  - { id: macos, label: macOS }
recommended: claudeCode         # bought patterns: the best-practice product, if there is one
builds:
  cloudGcp:agentPlatformEndpoints:   # "<platform>:<host>" ("mapped" for null), or a product id
    - block: registry                # a block of the pattern's drawing
      title: Model weights            # optional, where the drawing's name would mislead
      steps:
        - text: Create a bucket with uniform access ...
          sets: [gcsUniformAccess]    # the catalogue settings this step puts in place
          on: [macos]                 # endpoint: only on these devices
      code:
        - { lang: terraform, label: "Terraform, google provider", url: https://..., text: "..." }
enterprise:                     # per service id: this pattern's steps, which replace the shared ones
  govIdentity:
    - text: ...
```

## Rules the build enforces

- The file is named for its `pattern`, and the pattern exists. `verified` is `"YYYY-MM-DD"`.
- A target's `host` is a hosting option of that platform's mapping, or `null`. Labels are at most
  60 characters, lines at most 200. Every target after the first has `ifNot`.
- A build key is `<platform>:<host|mapped>` for a mapped platform, or a product on the pattern.
- A component's `block` is a block of the pattern. Every component has steps.
- A step is one action in at most 320 characters. It does not say "consider", "as appropriate",
  "if needed", "where possible" or "ensure": a step is an action, not advice.
- `sets` names settings that a product on this pattern has (in `enterprise.yaml`, any catalogue
  setting). A setting that doesn't apply to the path chosen simply doesn't show.
- `on` names the pattern's own devices. `standard` names a key of `enterprise.yaml`'s standards.
- `kind` is people, process or technology. It is recorded, not shown on every step.
- Code has a `lang` from data/implement's list, a label, the https page its names are spelled as
  on, and no secrets: use `<placeholders>`.
- `enterprise` keys are service ids from `enterprise.yaml`.

## Writing steps

- Lead with the managed service where the platform has one; the full spin-up is the fall-back, or
  the best practice on premises.
- Write what to do, in the order you do it, in the vendor's words for the console or the command.
  Check each step against the vendor's current page and set `verified` to that day.
- Name in `sets` every setting the step puts in place, so the reader sets it as they build. Settings
  no step names are listed after the steps, so none is lost.
- Nothing here has been run by the project. The page says so beside the download.
