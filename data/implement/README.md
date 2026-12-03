# How to implement a setting

One file per product or platform, named by its id (`cloudAws.yaml`, `toolClaudeCode.yaml`): for
each of its setting rows (`settings:` in `data/clouds/` or `data/tooling/`), how to put the row's
recommended value in place. It is the tactical layer under a row. The row says what to set, to what
and why; this file says where to click, what to run and what to commit, so that a person or an
agent handed it can do it.

The build checks every entry against its row, writes `public/data/implement/<id>.json` for the
browser (never into the bundle every page loads), and Enable shows it when a control is opened.

```yaml
product: cloudAws            # the tool or platform id the rows belong to
settings:
  guardrailPiiMask:          # a setting id of that product
    verified: "2026-12-03"   # the day the steps, commands and resource names were checked
    steps:                   # the console or admin screen, in order: one click or field per step
      - Open the Amazon Bedrock console and choose Guardrails › Create guardrail.
      - Under Sensitive information filters, add the PII types and set the action to Mask.
    code:                    # optional: what applies the recommended value, each complete
      - lang: terraform      # terraform | cli | json | yaml | bicep | powershell | bash | python | typescript | toml | hcl | rego | xml | ini
        label: Terraform, hashicorp/aws
        url: https://github.com/hashicorp/terraform-provider-aws/blob/main/website/docs/r/bedrock_guardrail.html.markdown
        text: |
          resource "aws_bedrock_guardrail" "this" { ... }
    note: One sentence where it matters, a prerequisite or a limit.
```

## Rules

1. **Applies the row's recommended value, no other.** The steps and the code end with the setting
   at the row's `recommended` (and `value`). A stricter or looser value belongs in the row, not here.
2. **Sourced, every name.** Every resource type, argument, CLI command, flag, policy key and console
   label is spelled as on the page `url` names: the vendor's own reference, the provider's resource
   page, the CLI reference. A code block whose resource or flag is not on its page is removed, not
   guessed. Where the vendor has no Terraform resource or no CLI for it, there is no such block:
   `note` says so in one sentence and the steps carry it.
3. **Steps are clicks, not advice.** Each step is one action with the vendor's own labels, in the
   order the screen presents them: at most ten. No "consider", no "ensure", no "as appropriate".
4. **Code is complete and safe to read.** A block runs or applies as written once its
   `<placeholders>` are filled; in Terraform and other languages placeholders sit inside strings
   (`"<gateway-id>"`) or as variables (`var.gateway_id`). No secret, key or token values, no account
   ids, no real hostnames of anyone's.
5. **A practice has steps, and code only where it is code.** A row marked `practice: true` is done
   by people or the organisation's own code: its steps say how; a block appears only where the
   practice is code (an SCP, a hook, a policy file).
6. **Nothing has been run by this project.** The page says so beside every block. A reader applies
   it in their own account, through their own change process.
