/**
 * PROTOTYPE (Enable as a playbook, three test tabs on Self-hosted model inference only).
 *
 * What the prototype adds to the catalogue's own data, and nothing else:
 *
 * 1. Where it can be deployed, per platform, as one best practice and at most two fall-backs,
 *    each a hosting option the mapping already has (`host`), or a managed service it lists.
 * 2. How each component is built on that path: a few steps and, where there is one, the command
 *    or Terraform that creates it. `sets` names the setting rows (already in data/clouds) that a
 *    step puts in place, so a layout can show the control at the step where it is set.
 *
 * The controls and settings themselves still come from the pattern and the platform's rows,
 * exactly as on Enable. The build steps were written for this prototype and have not been
 * checked line by line against the vendor pages the way data/implement is; the UI says so.
 */

export interface DeployTarget {
  /** The hosting option id in the mapping (data/clouds/<cloud>.yaml), or null for the mapped one. */
  host: string | null;
  /** A few words, as the chooser shows it. */
  label: string;
  /** One line: who runs what. */
  line: string;
  /** For a fall-back: the product or capability whose absence leads here. */
  ifNot?: string;
}

/** Per platform: the best practice first, then what to use if it is not available to you. */
export const DEPLOY_TARGETS: Record<string, DeployTarget[]> = {
  cloudGcp: [
    {
      host: "agentPlatformEndpoints",
      label: "Agent Platform endpoint (Vertex AI)",
      line: "Google runs serving, scaling and patching of your open-weights model; you bring the weights, the gateway and who may call it.",
    },
    {
      host: null,
      label: "GKE with vLLM",
      line: "You run vLLM on GKE GPU node pools behind GKE Inference Gateway.",
      ifNot: "Agent Platform endpoints, or you need GKE Inference Gateway routing or Confidential GKE Nodes",
    },
  ],
  cloudAws: [
    {
      host: "bedrockCustomModelImport",
      label: "Bedrock Custom Model Import",
      line: "AWS serves your imported weights through the Bedrock runtime; you bring the weights and who may call it.",
    },
    {
      host: "sageMakerEndpoints",
      label: "SageMaker AI endpoint",
      line: "AWS runs the endpoint's instances; you bring the vLLM container, the weights and the gateway.",
      ifNot: "Bedrock Custom Model Import, or your model's architecture is not one it imports",
    },
    {
      host: null,
      label: "EKS with vLLM",
      line: "You run vLLM on EKS GPU nodes behind your gateway.",
      ifNot: "SageMaker AI either",
    },
  ],
  cloudAzure: [
    {
      host: "foundryModels",
      label: "Foundry Models (managed compute)",
      line: "Microsoft runs the serving runtime for a catalogue model or your weights; you bring the gateway and who may call it.",
    },
    {
      host: "managedOnlineEndpoints",
      label: "Azure ML managed online endpoint",
      line: "Azure runs the endpoint's instances; you bring the vLLM container, the weights and the gateway.",
      ifNot: "Foundry managed compute, or your model is not in its catalogue",
    },
    {
      host: null,
      label: "AKS with vLLM (KAITO)",
      line: "You run vLLM on AKS GPU node pools behind API Management.",
      ifNot: "Azure ML endpoints either",
    },
  ],
  cloudOnPrem: [
    {
      host: null,
      label: "Kubernetes with vLLM and LiteLLM",
      line: "You build every tier: object storage, GPU nodes, vLLM, the gateway and the identity behind them.",
    },
    {
      host: "kserve",
      label: "KServe",
      line: "KServe's Hugging Face runtime serves the model; the rest is the same build.",
      ifNot: "a plain Kubernetes deployment, because your platform team standardises on KServe",
    },
  ],
};

export interface BuildCode {
  lang: "terraform" | "cli" | "bash" | "yaml";
  label: string;
  text: string;
  url?: string;
}

export interface BuildStep {
  text: string;
  /** Setting ids (rows of the platform's settings) this step puts in place. */
  sets?: string[];
}

export interface ComponentBuild {
  /** The pattern's block id; its controls are the ones Enable lists for that component. */
  block: string;
  /** The component's name in the build, where the drawing's title would mislead. */
  title?: string;
  steps: BuildStep[];
  code?: BuildCode[];
}

/**
 * The build per path, in the order you build it: what is depended on first. Keyed by
 * `<platform>:<host or "mapped">`. A path with no entry falls back to the vendor's quickstarts.
 */
export const BUILDS: Record<string, ComponentBuild[]> = {
  "cloudGcp:agentPlatformEndpoints": [
    {
      block: "storage",
      title: "Model weights",
      steps: [
        { text: "Create a Cloud Storage bucket for approved weights in the serving project, in the endpoint's region.", sets: ["gcsUniformAccess"] },
        { text: "Grant write to the intake pipeline's service account only; nothing else writes to it." },
        { text: "In the intake pipeline, fetch the release from Hugging Face, keep only safetensors, sign it, and copy it to gs://<bucket>/<model>/<version>/." },
      ],
      code: [
        {
          lang: "terraform",
          label: "Weights bucket",
          url: "https://github.com/hashicorp/terraform-provider-google/blob/main/website/docs/r/storage_bucket.html.markdown",
          text: `resource "google_storage_bucket" "weights" {
  name                        = var.weights_bucket
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  versioning {
    enabled = true
  }
}`,
        },
      ],
    },
    {
      block: "registry",
      title: "Model registry",
      steps: [
        { text: "Upload the signed version to Agent Platform Model Registry with the vLLM serving container and the bucket path as its artefacts." },
        { text: "Give the approved version the default alias; a rollback moves the alias back." },
      ],
      code: [
        {
          lang: "cli",
          label: "Upload the model with the vLLM container",
          url: "https://docs.cloud.google.com/sdk/gcloud/reference/ai/models/upload",
          text: `gcloud ai models upload \\
  --region=REGION \\
  --display-name=MODEL_NAME \\
  --container-image-uri=REGION-docker.pkg.dev/PROJECT/serving/vllm:VERSION \\
  --artifact-uri=gs://WEIGHTS_BUCKET/MODEL/VERSION \\
  --container-ports=8080 \\
  --container-predict-route=/v1/chat/completions \\
  --container-health-route=/health`,
        },
      ],
    },
    {
      block: "api",
      title: "Serving container (vLLM)",
      steps: [
        { text: "Build the vLLM image from a pinned release into a private Artifact Registry repository." },
        { text: "Start vLLM without dev mode or runtime adapter loading; the gateway sets a per-tenant cache_salt on every request.", sets: ["vllmServingConfig"] },
        { text: "Grant aiplatform.endpoints.predict on the endpoint to the gateway's service account alone.", sets: ["endpointPredictGatewayOnly"] },
      ],
    },
    {
      block: "runtime",
      title: "Inference endpoint",
      steps: [
        { text: "Create a dedicated endpoint per sensitivity tier, private over Private Service Connect, allowlisting only the gateway's project.", sets: ["endpointPscPrivate"] },
        { text: "Deploy the model to it with its own machine type, GPUs and replica range.", sets: ["endpointDedicatedResources"] },
        { text: "Turn on access logging as you deploy; keep container logging on.", sets: ["endpointAccessLogging"] },
        { text: "Leave the default service account unless the container must call other services.", sets: ["endpointServiceAccount"] },
      ],
      code: [
        {
          lang: "cli",
          label: "Deploy the model to the endpoint",
          url: "https://docs.cloud.google.com/sdk/gcloud/reference/ai/endpoints/deploy-model",
          text: `gcloud ai endpoints deploy-model ENDPOINT_ID \\
  --region=REGION \\
  --model=MODEL_ID \\
  --display-name=MODEL_NAME-VERSION \\
  --machine-type=g2-standard-12 \\
  --accelerator=type=nvidia-l4,count=1 \\
  --min-replica-count=1 \\
  --max-replica-count=3 \\
  --enable-access-logging \\
  --traffic-split=0=100`,
        },
      ],
    },
    {
      block: "gateway",
      title: "AI gateway (Apigee)",
      steps: [
        { text: "Create a Model Armor template for the tier that screens prompts and responses." },
        { text: "Create an Apigee proxy whose target is the endpoint's Private Service Connect address on port 443." },
        { text: "Add VerifyIAM so each caller is checked against IAM." },
        { text: "Add SpikeArrest per client and tenant, with the API product's quotas.", sets: ["apigeeSpikeArrest"] },
        { text: "Add SanitizeUserPrompt on the request and SanitizeModelResponse on the response, naming the template.", sets: ["apigeeSanitizeModelResponse"] },
      ],
    },
    {
      block: "consumers",
      title: "Consuming applications",
      steps: [
        { text: "Give each application its own service account and an Apigee app on the model's API product." },
        { text: "Point the application at the gateway's address, never the endpoint's." },
      ],
    },
  ],

  "cloudGcp:mapped": [
    {
      block: "storage",
      title: "Model weights",
      steps: [
        { text: "Create a Cloud Storage bucket for approved weights in the serving project.", sets: ["gcsUniformAccess"] },
        { text: "In the intake pipeline, fetch the release from Hugging Face, keep only safetensors, sign it, and copy it to gs://<bucket>/<model>/<version>/." },
        { text: "Give the vLLM pods' Kubernetes service account read on the bucket through Workload Identity Federation." },
      ],
      code: [
        {
          lang: "terraform",
          label: "Weights bucket",
          url: "https://github.com/hashicorp/terraform-provider-google/blob/main/website/docs/r/storage_bucket.html.markdown",
          text: `resource "google_storage_bucket" "weights" {
  name                        = var.weights_bucket
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  versioning {
    enabled = true
  }
}`,
        },
      ],
    },
    {
      block: "registry",
      title: "Model registry",
      steps: [
        { text: "Record each version in Agent Platform Model Registry and give the approved one the default alias." },
        { text: "A promotion job copies the aliased version to the path vLLM loads and rolls the deployment." },
      ],
    },
    {
      block: "runtime",
      title: "GKE cluster and GPU node pool",
      steps: [
        { text: "Create a GKE cluster with Dataplane V2, private nodes and Workload Identity Federation." },
        { text: "Add a GPU node pool per sensitivity tier, with no Cloud NAT route.", sets: ["servingPrivateNodes", "confidentialGpuNodes"] },
      ],
      code: [
        {
          lang: "cli",
          label: "Cluster and GPU node pool",
          url: "https://docs.cloud.google.com/sdk/gcloud/reference/container/clusters/create",
          text: `gcloud container clusters create serving \\
  --region=REGION \\
  --enable-dataplane-v2 \\
  --enable-private-nodes \\
  --enable-ip-alias \\
  --workload-pool=PROJECT_ID.svc.id.goog

gcloud container node-pools create gpu-tier1 \\
  --cluster=serving \\
  --region=REGION \\
  --machine-type=g2-standard-12 \\
  --accelerator=type=nvidia-l4,count=1,gpu-driver-version=latest \\
  --enable-private-nodes`,
        },
      ],
    },
    {
      block: "api",
      title: "vLLM and its InferencePool",
      steps: [
        { text: "Deploy vLLM from a pinned image in private Artifact Registry, mounting the bucket read-only with Cloud Storage FUSE." },
        { text: "Start it without dev mode or runtime adapter loading; the gateway sets a per-tenant cache_salt.", sets: ["vllmServingConfig"] },
        { text: "Create one InferencePool per model with its endpoint picker." },
      ],
    },
    {
      block: "gateway",
      title: "AI gateway (GKE Inference Gateway)",
      steps: [
        { text: "Create the Gateway and an HTTPRoute to the InferencePool." },
        { text: "Turn on Model Armor for the pool, blocking on violation.", sets: ["modelArmorInferenceGateway"] },
        { text: "Call Apigee through a traffic extension for keys and quotas.", sets: ["apigeeSpikeArrest"] },
        { text: "Default-deny network policy: only the gateway and the endpoint picker reach vLLM.", sets: ["gkeNetworkPolicy"] },
      ],
    },
    {
      block: "consumers",
      title: "Consuming applications",
      steps: [
        { text: "Publish the gateway through Private Service Connect to each consuming VPC." },
        { text: "Give each application its own Apigee key on the model's API product." },
      ],
    },
  ],

  "cloudAws:bedrockCustomModelImport": [
    {
      block: "storage",
      title: "Model weights",
      steps: [
        { text: "Put the approved release in Hugging Face format (safetensors, config.json, tokenizer files) in an S3 bucket encrypted with your KMS key." },
        { text: "Give write to the intake pipeline only." },
      ],
    },
    {
      block: "runtime",
      title: "Imported model",
      steps: [
        { text: "Create an IAM service role that lets Amazon Bedrock read the bucket." },
        { text: "In the Bedrock console, open Imported models and choose Import model; point it at the S3 location, the role and your KMS key." },
      ],
      code: [
        {
          lang: "cli",
          label: "Start the import job",
          url: "https://docs.aws.amazon.com/cli/latest/reference/bedrock/create-model-import-job.html",
          text: `aws bedrock create-model-import-job \\
  --job-name MODEL-VERSION-import \\
  --imported-model-name MODEL-VERSION \\
  --role-arn arn:aws:iam::ACCOUNT_ID:role/BedrockModelImport \\
  --model-data-source '{"s3DataSource":{"s3Uri":"s3://WEIGHTS_BUCKET/MODEL/VERSION/"}}'`,
        },
      ],
    },
    {
      block: "api",
      title: "Access to the model",
      steps: [
        { text: "Create an interface VPC endpoint for bedrock-runtime in the gateway's VPC." },
        { text: "Allow bedrock:InvokeModel on the imported model's ARN to the gateway's role alone." },
      ],
    },
    {
      block: "gateway",
      title: "AI gateway",
      steps: [
        { text: "Front the model with your gateway: tenant identity, quotas, and screening of prompts and responses." },
        { text: "Retry ModelNotReadyException while a copy of an idle model is restored." },
      ],
    },
  ],

  "cloudAzure:foundryModels": [
    {
      block: "runtime",
      title: "Foundry project and deployment",
      steps: [
        { text: "Create a Foundry resource and project with public network access disabled and a private endpoint." },
        { text: "From the model catalogue, deploy the open model to managed compute with dedicated capacity per sensitivity tier." },
      ],
    },
    {
      block: "api",
      title: "Access to the model",
      steps: [
        { text: "Use Microsoft Entra ID for the deployment, not keys." },
        { text: "Grant the role that may call it to API Management's managed identity alone." },
      ],
    },
    {
      block: "gateway",
      title: "AI gateway (API Management)",
      steps: [
        { text: "Import the deployment into API Management as an API behind the internal virtual network." },
        { text: "Add token rate limits per subscription and Content Safety on prompts and completions." },
      ],
    },
  ],

  "cloudOnPrem:mapped": [
    {
      block: "storage",
      title: "Model weights (object storage)",
      steps: [
        { text: "Create a versioned bucket on Ceph Object Gateway with Object Lock for releases.", sets: ["objectStoreVersioningLock"] },
        { text: "One writer (the intake pipeline); read only by the serving workload.", sets: ["objectStoreBucketPolicy"] },
        { text: "Serving pods get short-lived credentials through STS web identity, not static keys.", sets: ["cephRgwStsWebIdentity"] },
      ],
    },
    {
      block: "registry",
      title: "Model registry",
      steps: [
        { text: "Register each signed version in MLflow and move the approved one to the production stage." },
      ],
    },
    {
      block: "runtime",
      title: "Kubernetes GPU nodes",
      steps: [
        { text: "Install the NVIDIA GPU Operator on the GPU nodes." },
        { text: "Taint a GPU pool per sensitivity tier; serving pods tolerate only their own.", sets: ["k8sGpuNodeTaints"] },
        { text: "Pull images only from Harbor's proxy cache.", sets: ["harborProxyCache"] },
      ],
    },
    {
      block: "api",
      title: "vLLM server",
      steps: [
        { text: "Deploy vLLM from a pinned image with an API key that only the gateway holds.", sets: ["vllmApiKey"] },
        { text: "Load local weights only, with no Hugging Face token in the pod.", sets: ["vllmOfflineMode"] },
        { text: "Turn off usage statistics.", sets: ["vllmUsageStatsOff"] },
        { text: "The gateway sets a per-tenant cache_salt on every request.", sets: ["vllmCacheSalt"] },
      ],
      code: [
        {
          lang: "yaml",
          label: "vLLM container (excerpt)",
          url: "https://docs.vllm.ai/en/latest/serving/openai_compatible_server.html",
          text: `containers:
  - name: vllm
    image: harbor.internal/proxy/vllm/vllm-openai:VERSION
    args: ["--model", "/models/MODEL/VERSION", "--port", "8000"]
    env:
      - { name: VLLM_API_KEY, valueFrom: { secretKeyRef: { name: vllm-api-key, key: key } } }
      - { name: HF_HUB_OFFLINE, value: "1" }
      - { name: VLLM_NO_USAGE_STATS, value: "1" }
      - { name: DO_NOT_TRACK, value: "1" }`,
        },
      ],
    },
    {
      block: "gateway",
      title: "AI gateway (LiteLLM)",
      steps: [
        { text: "Deploy LiteLLM Proxy in offline mode, with no pass-through routes.", sets: ["litellmTelemetryOff", "litellmPassThroughOff"] },
        { text: "Budgets and rate limits on every key and team.", sets: ["litellmBudgetsRateLimits"] },
        { text: "Guardrails on prompts and responses, on by default.", sets: ["litellmGuardrailsInput", "litellmGuardrailsOutput"] },
        { text: "Default-deny network policy; only the gateway reaches vLLM.", sets: ["k8sNetworkPolicyDefaultDeny"] },
        { text: "Egress only to named hosts, through the proxy.", sets: ["ciliumFqdnEgress", "egressProxyAllowlist"] },
      ],
    },
    {
      block: "consumers",
      title: "Consuming applications",
      steps: [
        { text: "Issue each team a LiteLLM virtual key, held in Vault." },
        { text: "Point applications at the gateway; they have no network path to vLLM." },
      ],
    },
  ],
};

export const buildKey = (platform: string, host: string | null) => `${platform}:${host ?? "mapped"}`;

// --- Step 3: the enterprise controls, as steps -------------------------------------------------------

/** People, process or technology: what kind of work a step is. */
export type StepKind = "people" | "process" | "technology";

export interface Standard {
  name: string;
  url: string;
}

export interface EnterpriseStep {
  /** What kind of work it is. Recorded for filtering and the runbook, not shown on every step. */
  kind: StepKind;
  text: string;
  /** For a technology step: what to use, per platform id, with "*" for any other. */
  use?: Record<string, string>;
  /** The standard or framework a process follows. */
  standard?: Standard;
  /** Setting ids, on any platform, this step puts in place: only those of the platform chosen show. */
  sets?: string[];
}

export interface EnterpriseService {
  /** The governance block id, PROCESSES, or an id of its own for a service the drawing has no box for. */
  id: string;
  title: string;
  /** One line: what it is for. */
  line: string;
  steps: EnterpriseStep[];
}

const STD = {
  aiRmf: { name: "NIST AI RMF 1.0", url: "https://www.nist.gov/itl/ai-risk-management-framework" },
  genAiProfile: { name: "NIST AI 600-1 (generative AI profile)", url: "https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence" },
  iso42001: { name: "ISO/IEC 42001", url: "https://www.iso.org/standard/42001" },
  zeroTrust: { name: "NIST SP 800-207 (zero trust)", url: "https://csrc.nist.gov/pubs/sp/800/207/final" },
  ssdfAi: { name: "NIST SP 800-218A (secure development for AI)", url: "https://csrc.nist.gov/pubs/sp/800/218/a/final" },
  modelSigning: { name: "OpenSSF Model Signing", url: "https://github.com/sigstore/model-transparency" },
  mlBom: { name: "CycloneDX ML-BOM", url: "https://cyclonedx.org/specification/overview/" },
  incident: { name: "NIST SP 800-61r3 (incident response)", url: "https://csrc.nist.gov/pubs/sp/800/61/r3/final" },
  owaspLlm: { name: "OWASP Top 10 for LLM applications", url: "https://genai.owasp.org/llm-top-10/" },
} satisfies Record<string, Standard>;

/**
 * The shared services, in the order an organisation sets them up: who is accountable first, then
 * identity and secrets, then what is let in, then seeing and responding, then releasing. Each step
 * says whether it is people, process or technology; a technology step recommends what to use on
 * the platform chosen, a process step the standard it follows.
 */
export const ENTERPRISE: EnterpriseService[] = [
  {
    id: "governance",
    title: "AI governance",
    line: "Who is accountable, what is approved, and how risk is judged.",
    steps: [
      { kind: "people", text: "Name an accountable owner for the deployment and an on-call team for the serving tier." },
      { kind: "process", text: "Record the deployment in the AI inventory: model and version, the data it may see, its callers and its sensitivity tier.", standard: STD.iso42001 },
      { kind: "process", text: "Approve each model before intake: publisher, licence and intended use.", standard: STD.iso42001 },
      { kind: "process", text: "Assess the risks before go-live and for every new model, starting from this pattern’s threat model.", standard: STD.genAiProfile },
      { kind: "process", text: "Publish an acceptable-use policy for the teams that call it, and review it every year.", standard: STD.aiRmf },
    ],
  },
  {
    id: "govIdentity",
    title: "Identity",
    line: "Every caller and workload has its own identity, checked at the gateway.",
    steps: [
      {
        kind: "technology",
        text: "Give each calling application its own workload identity; no shared keys.",
        use: { cloudGcp: "Workload Identity Federation and one service account per app", cloudAws: "IAM roles per app (EKS Pod Identity on EKS)", cloudAzure: "Managed identities per app", cloudOnPrem: "Kubernetes service account tokens and Keycloak clients", "*": "your platform’s workload identity" },
        standard: STD.zeroTrust,
        sets: ["k8sServiceAccountTokens", "eksPodIdentity"],
      },
      { kind: "technology", text: "Have the gateway check every caller’s identity before it forwards a request.", sets: ["apigeeVerifyIam", "gatewayInboundJwt", "apimValidateToken", "litellmVirtualKeys"] },
      { kind: "technology", text: "Let workloads reach other services through short-lived credentials only.", sets: ["vaultKubernetesAuth"] },
      { kind: "process", text: "Review who may call each tier every quarter, and remove unused apps and keys." },
    ],
  },
  {
    id: "govSecrets",
    title: "Secrets and keys",
    line: "As few secrets as possible, each held centrally and rotated.",
    steps: [
      { kind: "technology", text: "Stop long-lived keys from being created at all.", use: { cloudGcp: "Organization Policy constraint on service account key creation", "*": "an organisation-wide policy" }, sets: ["disableSaKeyCreation", "vaultDynamicSecrets"] },
      {
        kind: "technology",
        text: "Keep the secrets that remain (the intake job’s Hugging Face token, the gateway’s keys) in a secrets manager.",
        use: { cloudGcp: "Secret Manager", cloudAws: "AWS Secrets Manager", cloudAzure: "Azure Key Vault", cloudOnPrem: "HashiCorp Vault or OpenBao", "*": "your secrets manager" },
        sets: ["litellmMasterKey", "storageSharedKeyAccess"],
      },
      { kind: "process", text: "Rotate them on a schedule, and whenever someone leaves the owning team.", sets: ["secretsRotation", "litellmKeyRotation"] },
    ],
  },
  {
    id: "govSupplyChain",
    title: "Model and software supply chain",
    line: "Only scanned, signed, recorded models and images reach serving.",
    steps: [
      { kind: "process", text: "Gate intake: safetensors only, from approved publishers, scanned before promotion.", standard: STD.ssdfAi, sets: ["modelFormatScan", "modelScanFiles", "guardDutyS3Malware", "defenderMalwareScanning"] },
      { kind: "technology", text: "Sign each release, and verify its signature and digest when it loads.", standard: STD.modelSigning, sets: ["modelSignatureVerify", "modelSigningVerify", "releaseDigestCheck", "modelLoadVerification"] },
      { kind: "technology", text: "Record every version with its source, licence and scan result: the model’s bill of materials.", standard: STD.mlBom, sets: ["modelVersionAliases", "mlflowModelRegistryStages", "smModelApproval", "servingModelRecord"] },
      {
        kind: "technology",
        text: "Scan serving images continuously and send findings to the image’s owner.",
        use: { cloudGcp: "Artifact Registry scanning", cloudAws: "Amazon ECR enhanced scanning (Inspector)", cloudAzure: "Defender for Containers", cloudOnPrem: "Harbor with Trivy", "*": "your registry’s scanner" },
        sets: ["containerScanning", "ecrEnhancedScanning", "inspectorCodeSecurity", "defenderContainerVa", "harborVulnerabilityGate", "trivyScanPipeline"],
      },
    ],
  },
  {
    id: "govObservability",
    title: "Monitoring and response",
    line: "See every call, alert on abuse, and know who pulls the plug.",
    steps: [
      {
        kind: "technology",
        text: "Log every call at the gateway with app, user, tenant and model, with personal data redacted.",
        use: { cloudGcp: "Cloud Logging", cloudAws: "CloudWatch Logs and CloudTrail", cloudAzure: "Azure Monitor", cloudOnPrem: "OpenTelemetry Collector, Loki and Langfuse", "*": "your log platform" },
        sets: ["apigeeMessageLogging", "litellmLoggingCallbacks", "gatewayResponseInterceptor", "cloudTrailDataEvents", "apimGatewayLogs"],
      },
      { kind: "technology", text: "Send the logs to your SIEM and alert on quota spikes, guardrail blocks and unusual callers." },
      { kind: "process", text: "Add AI incidents to the incident response plan: who may pull a model or cut a tenant off, and how fast.", standard: STD.incident },
      { kind: "people", text: "Run a tabletop exercise on a poisoned model release once a year." },
    ],
  },
  {
    id: "processes",
    title: "Release and rollback",
    line: "New versions are tested, rolled out in steps, and can be taken back.",
    steps: [
      { kind: "process", text: "Evaluate each new version for quality and with red-team prompts before it serves.", standard: STD.owaspLlm },
      { kind: "technology", text: "Send a small share of traffic to the new version, then raise it.", sets: ["endpointTrafficSplit", "inferencePoolRollout", "gatewayWeightedRoute", "apimWeightedPool", "litellmFallbacksRouting", "smDeploymentGuardrails", "amlEndpointTraffic", "cloudRunTrafficSplit"] },
      { kind: "process", text: "Roll back by moving the approved alias back; keep the previous version deployed until it is retired.", sets: ["modelVersionAliases", "mlflowModelRegistryStages"] },
    ],
  },
];

// --- Sample organisation status, for the preview only ------------------------------------------------

/**
 * An invented organisation's status, so the prototype can show what the overlay looks like:
 * data/org/ ships empty. Only the prototype's "Sample status" switch reads it; nothing else does.
 */
export const SAMPLE_STATUS: {
  controls: Record<string, "enabled" | "inProgress" | "gap">;
  settings: Record<string, "enabled" | "testing" | "notEnabled">;
} = {
  controls: {
    "AML.M0014": "inProgress",
    "AML.M0023": "enabled",
    "AML.M0024": "enabled",
    "D3-FA": "enabled",
    "cap-staged-rollout-gate": "inProgress",
    "D3-AA": "enabled",
    "AML.M0004": "enabled",
    "cap-output-guardrails": "gap",
    "D3-HBPI": "inProgress",
    "D3-AVE": "enabled",
    "AML.M0005": "enabled",
    "D3-ACH": "gap",
    "D3-NI": "inProgress",
    "D3-CH": "enabled",
  },
  settings: {
    gcsUniformAccess: "enabled",
    endpointPscPrivate: "enabled",
    endpointDedicatedResources: "testing",
    endpointAccessLogging: "enabled",
    endpointServiceAccount: "enabled",
    vllmServingConfig: "notEnabled",
    endpointPredictGatewayOnly: "notEnabled",
    apigeeSpikeArrest: "enabled",
    apigeeSanitizeModelResponse: "notEnabled",
    apigeeVerifyIam: "enabled",
    disableSaKeyCreation: "enabled",
    modelFormatScan: "enabled",
    modelSignatureVerify: "testing",
    modelVersionAliases: "enabled",
    containerScanning: "enabled",
    apigeeMessageLogging: "enabled",
    endpointTrafficSplit: "testing",
    gkeNetworkPolicy: "testing",
    servingPrivateNodes: "enabled",
    confidentialGpuNodes: "notEnabled",
    modelArmorInferenceGateway: "notEnabled",
    inferencePoolRollout: "testing",
  },
};
