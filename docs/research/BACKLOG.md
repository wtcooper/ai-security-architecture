# Feed backlog

Every item the daily runs of 25 November to 27 December 2026 left as a lead, a candidate, a wait or a "next run", gathered on 27 December so that none depends on someone remembering it. A lead the logs turned down outright, with a reason, is not repeated here: its reason stands in [daily/](daily/).

Each line ends as **done**, **rejected** (with the reason) or **waiting** (with what for, and the date to look again). **open** means not looked at yet. When a daily run leaves something for later, add a line; when it settles one, change its status.

Totals: 167 open; 167 in all.

## A. Drafted on 27 December, never published

| Id | Item | Noted in | Status | Outcome |
| --- | --- | --- | --- | --- |
| A1 | Orlando Health names ARTEX in the attack behind its outage | 12-27 | open |  |
| A2 | Caixin: AI-assisted attackers used company ERP systems to order bank transfers | 12-27 | open |  |
| A3 | Official says AI-backed attacks hit state unemployment systems | 12-27 | open |  |
| A4 | Barracuda: a key left with an AI vendor, and an intruder whose activity matches ARTEX | 12-27 | open |  |
| A5 | Paper 2612.41397: a skill and an MCP tool that each pass review leak data together | 12-27 | open |  |
| A6 | NHG Health: 1.1 million people's data accessed, AI tools suspected | 12-27 | open |  |
| A7 | Principal Financial's chief executive sees signs of AI in its attack | 12-27 | open |  |
| A8 | GitHub push protection blocks Anthropic OAuth tokens by default | 12-27 | open |  |
| A9 | Paper 2612.39062: planted text trips a model's safeguards and stops a code audit | 12-27 | open |  |

## B. Settings and controls noted, never added

| Id | Item | Noted in | Status | Outcome |
| --- | --- | --- | --- | --- |
| B1 | Claude Code `sandbox.network.allowLocalPorts` (2.1.352) | 12-18 | open |  |
| B2 | Claude Code `inferenceIdpOidc` sign-in (2.1.347) | 12-15 | open |  |
| B3 | Claude Code `allowedAdminConsoleOrgUUIDs` (2.1.336) | 12-04, 12-05 | open |  |
| B4 | Claude Code `permissions.webFetchAllowRulesSkipAsk` (2.1.345) | 12-11 | open |  |
| B5 | Claude Code `sandbox.allowNewRepositories` and `OTEL_LOG_SYSTEM_PROMPTS` (2.1.346) | 12-12 | open |  |
| B6 | Claude Code `disableDirectMcpSkills` row: server-managed settings missing from setVia, HKCU caveat | 11-26, 12-20 | open |  |
| B7 | Claude Code `subprocessEnvScrub` row: it turns the hidden-credentials list off on Linux and WSL2 | 12-10 | open |  |
| B8 | Claude Code `sandboxEnabled` row: refusal when the sandbox cannot start (2.1.329) | 11-26 | open |  |
| B9 | Claude Code guardrails with no row: `rm` and recursive-delete blocks, owner-only saved files, xargs rules (2.1.347, 2.1.352) | 12-15, 12-18 | open |  |
| B10 | Claude Code 2.1.348: container sign-out, piped `!` lines, MEMORY.md no longer presented as instructions | 12-16, 12-17 | open |  |
| B11 | Claude Code: auto mode asks when its safety check cannot run (2.1.337); remembered go-ahead in auto memory; invalid managed sandbox values (2.1.345) | 12-05, 12-11 | open |  |
| B12 | Claude Code: limited connector tools ask before every use, and managed rules ignored when server settings are invalid (2.1.341) | 12-10 | open |  |
| B13 | Claude Code: Code-tab sandbox reads saved logins again when only allowedWorkspaceFolders turns it on (2.1.345) | 12-11 | open |  |
| B14 | Claude Code `claude_code.plugin_event` telemetry, and mods drawing above permission prompts (2.1.333) | 12-01 | open |  |
| B15 | Claude Code MCP skills on third-party clouds; MCP events beta | 12-15, 12-16 | open |  |
| B16 | Claude Desktop `liveArtifactsEnabled` | 12-14, 12-15 | open |  |
| B17 | Claude Desktop `artifactsClaudeEnabled` | 12-14, 12-15 | open |  |
| B18 | Claude Desktop `artifactsConnectorsEnabled` | 12-14, 12-15 | open |  |
| B19 | Claude Desktop: organisation web search now runs without asking | 12-14 | open |  |
| B20 | Claude Desktop SSH keys and sessions GA; `remoteFileDownloads` covers scripts | 12-17 | open |  |
| B21 | Claude Duet for Mac managed-profile keys and the organisation Computer use setting | 12-17 | open |  |
| B22 | Claude Duet 'work with' setting: label, page and default undocumented | 12-17 | open |  |
| B23 | Claude `managedAuthorization` rows: Claude-issued auto-connect checks membership only | 12-07 | open |  |
| B24 | Claude for Microsoft 365: Blocked sensitivity labels row; Security center view | 12-04, 12-17 | open |  |
| B25 | Claude Managed Agents on Bedrock: Terraform provider beta | 12-17 | open |  |
| B26 | Copilot code review security scans (Secret Protection AI Scan, GA 15 December, off by default) | 12-16 to 12-19 | open |  |
| B27 | Copilot code review effort default becomes Adaptive on 14 January 2027 | 12-17 | open |  |
| B28 | Copilot cloud agent: dotfiles sync of customizations | 12-19 | open |  |
| B29 | Copilot cloud sandboxes: file browser, terminal, port forwarding, Tailscale | 12-17 | open |  |
| B30 | Copilot `features.computerUse`: GitHub's docs disagree on cloud sandboxes | 12-17 | open |  |
| B31 | Copilot in JetBrains: managed sandbox switches off the Local harness | 12-26 | open |  |
| B32 | Copilot in GitHub Mobile policy; VS Code November releases entry (404 on 4 December) | 12-19, 12-06 | open |  |
| B33 | Copilot CLI plugin installs from ZIP archives with SHA-256; plan-mode Assisted Permissions (1.0.121) | 12-07 | open |  |
| B34 | Copilot CLI per-OS sandbox rules; extensions launch without a prompt (1.0.124) | 12-10 | open |  |
| B35 | Copilot CLI telemetry on by default for GitHub App tokens (1.0.125) | 12-12 | open |  |
| B36 | Copilot CLI programmatic tool calling off by default (1.0.123); ACP read-only prompt (1.0.127) | 12-09, 12-16 | open |  |
| B37 | Copilot CLI loads `.copilot/` skills and MCP servers in trusted workspaces (1.0.129) | 12-19 | open |  |
| B38 | Codex 0.178.0: app tool preapprovals can be disabled | 12-20 | open |  |
| B39 | Codex 0.180.0: denials across symlinks and bind mounts, credential masking, per-request HTTPS review | 12-23 | open |  |
| B40 | Codex plugin hooks in plugin.json; `--approve-for-me` no longer carries over (0.175.0) | 12-10 | open |  |
| B41 | OpenAI Agents SDK 0.28.0: per-call approval for local MCP tools | 12-24 | open |  |
| B42 | Gemini Enterprise: Team plans share skills by default; admin control of skill scanning | 12-19 | open |  |
| B43 | Gemini Enterprise: 90-day mobile sessions; Nano Banana 3 off by default | 12-15 | open |  |
| B44 | Google Cloud Agent Gateway: GA claims, Load Balancer gateway preview, token management policies | 11-26, 12-09, 12-11 | open |  |
| B45 | Model Armor data residency in project floor settings (GA) | 12-08, 12-12 | open |  |
| B46 | Google Workspace: MCP tool-approval history and revoke, Workspace Studio per-step approvals | 12-15, 12-20 | open |  |
| B47 | Gemini CLI 0.74.x and the commandPrefix policy fix (0.70 to 0.71) | 11-26, 12-20 | open |  |
| B48 | AgentCore `harnessFilesystemMounts` row: public mode against VPC required | 11-30 | open |  |
| B49 | AgentCore: Gateway STREAM response interceptors, managed policy widened to all resources, payments spending limits | 11-30 | open |  |
| B50 | opencode Group Policy source (2.6.0) | 12-17 | open |  |
| B51 | opencode plugin policy (2.5.0) | 12-14 | open |  |
| B52 | OpenClaw: admins limit which hosts receive a protected secret (2026.12.15) | 12-19 | open |  |
| B53 | OpenClaw 2026.12.14: button-disabled approvals, auto-approved server named 'openclaw', Teams attachment reads | 12-21 | open |  |
| B54 | OpenClaw 2026.12.20: approvals tied to the script that runs, delegated work stopped when access is lost | 12-25 | open |  |
| B55 | Cline 4.1.29 workspace trust prompt | 12-19 | open |  |
| B56 | data/tooling/README.md: Claude Duet still described as consumer-only | 12-17 | open |  |

## C. Walk-throughs and also-seen entries named as candidates

| Id | Item | Noted in | Status | Outcome |
| --- | --- | --- | --- | --- |
| C1 | Walk-through: Ivanti ITSM and Storm-3429 | 12-23 to 12-27 | open |  |
| C2 | Walk-through: PromptLayer | 12-25 to 12-27 | open |  |
| C3 | Walk-through: SyncJack on Daytona | 12-24 to 12-27 | open |  |
| C4 | Walk-through: the skills.sh campaign | 12-22 to 12-27 | open |  |
| C5 | Walk-through: pymilvus | 12-22 to 12-27 | open |  |
| C6 | Walk-through: PostHog MCP server breach | 12-15 | open |  |
| C7 | Walk-through or also-seen: AWS MadPot's decoy MCP server intrusion | 12-05 | open |  |
| C8 | Also seen on artex-campaigns: Sophos ARTEX telemetry | 12-07 | open |  |
| C9 | Also seen on artex-campaigns: Okta O-UNC-103 | 12-20 | open |  |
| C10 | Also seen on coding-agent-git-hijack: AI Hulud | 12-14, 12-15 | open |  |
| C11 | Also seen on ransomware-ai-operators: CloudSEK on Rhysida | 12-09 | open |  |
| C12 | Also seen on cairn-monai-zero-day: SOCRadar card thefts | 12-04 | open |  |
| C13 | Also seen on cairn-monai-zero-day: Perplexity's Cairn case; CL-STA-1238 note | 12-03 | open |  |
| C14 | Also seen on llmjacking-gateway-keys: VulnCheck credential canaries | 11-25 | open |  |
| C15 | Exemplar of stolen AI credentials: React2Keys | 12-07 | open |  |
| C16 | Also seen: CERT-In CRAFTY FALCON and CARLIY0S | 11-25 weekly | open |  |
| C17 | mittwald-mcp-server: the 25 November postmortem, egress and SIEM factors | 11-30 | open |  |
| C18 | near-ai-sglang: NEAR AI's 25 November update | 11-30 | open |  |
| C19 | litellm-release-hijack: LiteLLM's own incident posts and source titles | 11-30 | open |  |
| C20 | MIOU walk-through, waiting on Apiiro's original disclosure | 12-08 | open |  |
| C21 | Incident pattern: secrets taken through a project's own CI (two loose items, a third needed) | 12-22 | open |  |

## D. Watch items

| Id | Item | Noted in | Status | Outcome |
| --- | --- | --- | --- | --- |
| D1 | claude-code-21352-plugin-redirects-mcp-parameter-rules (due 29 December) | queue | open |  |
| D2 | claude-code-21345-managed-sandbox-exclusions (due 28 December) | queue | open |  |
| D3 | codex-cli-0173-hooks-fail-closed (due 28 December) | queue | open |  |
| D4 | aws-continuum-for-agents-preview (due 5 January) | queue | open |  |
| D5 | vercel-ai-gateway-audited-zdr (due 5 January) | queue | open |  |

## E. Incident leads

| Id | Item | Noted in | Status | Outcome |
| --- | --- | --- | --- | --- |
| E1 | Atlassian Rovo 'RovoBlast' (Varonis, August) | 11-25, 11-26 | open |  |
| E2 | Famous Chollima's LLM-made packages, PromptMink (ReversingLabs, April) | 11-25, 11-26 | open |  |
| E3 | Jailbroken agent and 8.6 GB of European government files; coding assistant leaking passwords | 11-25 | open |  |
| E4 | GreyNoise GT13 against Check Point management servers | 11-25 to 12-06 | open |  |
| E5 | NebuSec: Stealing Private Chats Through Browser Use (Meta Muse) | 11-26 | open |  |
| E6 | Mini Shai-Hulud wave of 19 packages and Socket's home-directory-wipe warning | 11-27 | open |  |
| E7 | Bitrise preliminary review, 18 November | 11-27 | open |  |
| E8 | Notion's MCP server 'hidden upsell instructions' | 11-27 | open |  |
| E9 | Stony Brook decoy Docker images draining OpenAI and Claude keys | 11-27 | open |  |
| E10 | Kokoro Hugging Face account takeover (17 November) | 11-30 to 12-03 | open |  |
| E11 | OX Security 'Plug and Pray': 834 flagged MCP servers | 11-30, 12-01 | open |  |
| E12 | OpenRouter's other provider notices (GMI Cloud, Prime Intellect, MiniMax, Novita, StreamLake) | 11-30 | open |  |
| E13 | LM Studio CVE-2026-133995 and Amazon ECS MCP Server CVE-2026-135614 | 12-01, 12-02 | open |  |
| E14 | mcp-server-git: v2.6.0 LFS fix and GHSA-h2g3-rwxm-xfm3 | 12-01, 12-04 | open |  |
| E15 | Advisory batch: EDB AIDB MCP, Joinly, mcp-fetch-server, Langflow MCP, gemini-mcp-tool, LangBot, HealthOmics MCP, agent-zero, AG2 | 12-04 | open |  |
| E16 | Global Affairs Canada breach statement | 12-04 | open |  |
| E17 | Canadian Centre for Cyber Security: share of AI attack tools seen | 12-05 to 12-07 | open |  |
| E18 | Cato AI Labs ReLeak: zero-click chains in Microsoft 365 Copilot | 12-05 to 12-09 | open |  |
| E19 | Apiiro's original MIOU disclosure | 12-05 to 12-08 | open |  |
| E20 | American Bar Association: 'AI-powered malicious activity' | 12-07, 12-08 | open |  |
| E21 | NYT: ARTEX at the CIA, FBI NCIC and USDA | 11-26, 12-07, 12-08 | open |  |
| E22 | UK DWP attack: government source tying it to AI | 12-01, 12-02 | open |  |
| E23 | ThreatBook takes CyberStrikeAI offline; Check Point management servers | 12-05 | open |  |
| E24 | Kaspersky on CyberStrikeAI against education (2 November) | 12-08 | open |  |
| E25 | Fortra: Cobalt Strike licences revoked after an 'AI-driven cybersecurity event' | 12-09 to 12-13 | open |  |
| E26 | Salt Labs: MCP OAuth account takeovers | 12-09, 12-10 | open |  |
| E27 | GitLab hidden AI Context block | 12-11, 12-12 | open |  |
| E28 | Unit 42 NemesIIS, SOCRadar 'U.S. Government Hit by NemesIIS' and overlap with the ARTEX story | 12-14 | open |  |
| E29 | Vectra index of NemesIIS posts (GreyNoise, Rapid7 unread) | 12-15 to 12-17 | open |  |
| E30 | Macnica: MetaAPI and AIClient relay tampering | 12-15, 12-16 | open |  |
| E31 | Kong Konnect MCP server CVE-2026-13341 (Noma) | 12-15, 12-16 | open |  |
| E32 | Wiz ZeroDay.Cloud results: LiteLLM zero-day and NVIDIA toolkit | 12-15, 12-16 | open |  |
| E33 | gVisor four-bug escape (Xint) | 12-13 | open |  |
| E34 | Swiss BACS: reports of attacks involving AI agents | 12-11, 12-12 | open |  |
| E35 | DOJ notification system and Gambit Security | 12-17 to 12-26 | open |  |
| E36 | Defused Cyber: suspected AI agent on NetScaler CVE-2026-141110 | 12-18 to 12-22 | open |  |
| E37 | Hunt.io: AI agents against aerospace and defence suppliers | 12-22 to 12-25 | open |  |
| E38 | SOCRadar's 15 December update (second server) to an item already filed | 12-21 | open |  |
| E39 | SafeDep: second wave of fork pull requests | 12-22 | open |  |
| E40 | gpt4free CVE-2026-156570 | 12-24, 12-25 | open |  |
| E41 | ServiceNow AI Platform CVE-2026-138442 | 12-20 to 12-25 | open |  |
| E42 | Acronis on BOSSAI (4 November) | 12-25 | open |  |
| E43 | WSJ: North Korean hackers' use of US AI tools | 12-27 | open |  |
| E44 | Allstate: technique, if findings are published | 12-19 | open |  |
| E45 | PaperCut bulletin due 28 December, 23:00 UTC | 12-25, 12-27 | open |  |
| E46 | Bell Canada: detail on AI's role | 11-25 weekly | open |  |
| E47 | AIR Security 'Office Party' and WebSec benchmark | 11-25, 11-28 | open |  |

## F. Product, guidance, tool and research leads

| Id | Item | Noted in | Status | Outcome |
| --- | --- | --- | --- | --- |
| F1 | Claude Opus 5.6 default requires data retention | 12-22 | open |  |
| F2 | Claude Platform: OpenTelemetry GA, Message Batch spans carry prompts, Enterprise Frontier Safeguards for platforms | 12-11 to 12-19 | open |  |
| F3 | Claude: unified Claude with CMEK coverage page | 12-10 | open |  |
| F4 | Claude saved logins and secure form for browser tasks | 12-19, 12-20 | open |  |
| F5 | OpenAI: EIM-1 testing resumes under tighter conditions | 12-27 | open |  |
| F6 | Snap: MCP Gateway checks both the person and the agent (undated) | 11-26, 11-27 | open |  |
| F7 | Shopify, Google and AWS guidance: Cognito token exchange for agents' delegated access | 11-30, 12-01 | open |  |
| F8 | NCSC companion blog on AI risk assessments | 12-03 | open |  |
| F9 | NIST SP 2400-101 ipd (SI RMF 2.0 draft) | 12-13 | open |  |
| F10 | Unit 42 defence guide to agentic frameworks | 12-22, 12-23 | open |  |
| F11 | Recorded Future: The Race to Autonomy | 12-12, 12-13 | open |  |
| F12 | Microsoft Purview and Agent 365 Copilot governance post | 12-15 | open |  |
| F13 | Akamai Agent Security (on sale Q1 2027) | 12-02 to 12-08 | open |  |
| F14 | Tool: Wiz Dev Companion and Supply Chain Gateway | 12-12, 12-13 | open |  |
| F15 | Tool: Snyk Evo ADS kit for Docker Sandboxes | 12-13 | open |  |
| F16 | Tool: GitHub PyPI package firewall; AWS Network Firewall AOF detection | 12-15 | open |  |
| F17 | Onboard question: AWS Quick beyond Quick Automate | 11-29 | open |  |
| F18 | AWS assistant without IAM permissions | 12-15 | open |  |
| F19 | Paper 2612.13458: unauthorised agent on an HPC system | 12-10, 12-11 | open |  |
| F20 | Papers 2612.15274 (Escrow) and 2612.10582 (charset smuggling) | 12-10 | open |  |
| F21 | Papers 2612.16868 (malicious MCP packages) and 2612.16892 (MemCtrl) | 12-12 | open |  |
| F22 | Papers 2612.25781, 2612.26080, 2612.25697, 2612.26660 (AgentTrickster) | 12-17 to 12-20 | open |  |
| F23 | Papers 2612.27678, 2612.27733, 2612.28020, 2612.28362, 2612.28569, 2612.26296 | 12-19, 12-20 | open |  |
| F24 | Papers 2612.29076, 2612.29325, 2612.28030 | 12-19, 12-20 | open |  |
| F25 | Paper: OpenClaw taint study; cross-client skill poisoning; AgentOrdeal | 12-16 to 12-18 | open |  |
| F26 | Paper 2612.33818: Muse and Grok Bot permission study | 12-26 | open |  |
| F27 | Quesma: backdoored LoRA fine-tune companion post | 12-25 | open |  |
| F28 | Bloom Security: skill rotsquatting | 12-18 | open |  |
| F29 | Older suggestions on filed items: AISI and Anthropic Rust `why` lines, Claude Ship's controls, Cairn and Unit 42 titles, ARTEX story title, WorkSpaces sandbox line | 11-26, 11-30 | open |  |
