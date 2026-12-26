/**
 * The AI providers and their models, for the choice in the quick start. Read from the providers' own model lists and from the
 * list of the Vercel AI Gateway on 26 December 2026. Models that are switched off are left out. Once the backend keeps the key,
 * the list should come from the provider itself.
 */
export interface Model { id: string; name: string; /** The provider has announced its end, or only serves earlier users. */ old: boolean }
export interface Provider { id: string; name: string; maker: string; /** How a key of this provider begins, where that is certain. */ key?: RegExp; models: Model[] }

/** `id|name` a line, the newest first; a minus in front marks an old one. */
const list = (s: string): Model[] => s.trim().split('\n').map((l) => { const [id, name] = l.trim().replace(/^-/, '').split('|'); return { id, name, old: l.trim()[0] === '-' }; });

export const PROVIDERS: Provider[] = [
  { id: 'claude', name: 'Claude', maker: 'Anthropic', key: /^sk-ant-/, models: list(`
    claude-opus-5-6|Claude Opus 5.6
    claude-fable-5-2|Claude Fable 5.2
    claude-mythos-5-2|Claude Mythos 5.2
    claude-sonnet-5-6|Claude Sonnet 5.6
    claude-haiku-5-5|Claude Haiku 5.5
    claude-opus-5-5|Claude Opus 5.5
    claude-sonnet-5-5|Claude Sonnet 5.5
    claude-fable-5-1|Claude Fable 5.1
    claude-mythos-5-1|Claude Mythos 5.1
    claude-fable-5|Claude Fable 5
    claude-mythos-5|Claude Mythos 5
    claude-opus-5|Claude Opus 5
    claude-sonnet-5|Claude Sonnet 5
    claude-opus-4-8|Claude Opus 4.8
    claude-opus-4-7|Claude Opus 4.7
    claude-opus-4-6|Claude Opus 4.6
    claude-sonnet-4-6|Claude Sonnet 4.6
    claude-haiku-4-5|Claude Haiku 4.5
    -claude-opus-4-5|Claude Opus 4.5`) },
  { id: 'gpt', name: 'GPT', maker: 'OpenAI', key: /^sk-(proj|svcacct)-/, models: list(`
    gpt-6.3-astra|GPT-6.3 Astra
    gpt-6.2-sol|GPT-6.2 Sol
    gpt-6.1-terra|GPT-6.1 Terra
    gpt-6-luna|GPT-6 Luna
    gpt-6.2-astra|GPT-6.2 Astra
    gpt-6.1-sol|GPT-6.1 Sol
    gpt-6-astra|GPT-6 Astra
    gpt-6-sol|GPT-6 Sol
    gpt-6.2-cyber|GPT-6.2 Cyber
    gpt-6-cyber|GPT-6 Cyber
    gpt-5.6-sol|GPT-5.6 Sol
    gpt-5.6-terra|GPT-5.6 Terra
    gpt-5.6-luna|GPT-5.6 Luna
    gpt-5.6-cyber|GPT-5.6 Cyber
    gpt-5.5-pro|GPT-5.5 Pro
    gpt-5.5|GPT-5.5
    gpt-5.4-pro|GPT-5.4 Pro
    gpt-5.4|GPT-5.4
    gpt-5.4-mini|GPT-5.4 mini
    gpt-5.2-pro|GPT-5.2 Pro
    gpt-5.2|GPT-5.2
    chat-latest|Chat latest
    -gpt-5.4-nano|GPT-5.4 nano
    -gpt-5.3-codex|GPT-5.3 Codex
    -gpt-5.1|GPT-5.1
    -gpt-4.1|GPT-4.1
    -gpt-4.1-mini|GPT-4.1 mini
    -gpt-4o|GPT-4o
    -gpt-4o-mini|GPT-4o mini`) },
  { id: 'gemini', name: 'Gemini', maker: 'Google', key: /^AIza/, models: list(`
    gemini-4-neon|Gemini 4 Neon
    gemini-4-argon|Gemini 4 Argon
    gemini-4-carbon|Gemini 4 Carbon
    gemini-4-hydrogen|Gemini 4 Hydrogen
    gemini-3.8-flash|Gemini 3.8 Flash
    gemini-3.6-flash|Gemini 3.6 Flash
    gemini-3.5-flash-lite|Gemini 3.5 Flash-Lite
    gemini-3.1-pro-preview|Gemini 3.1 Pro
    gemini-3.1-flash-lite|Gemini 3.1 Flash-Lite
    gemini-3-flash-preview|Gemini 3 Flash
    gemma-4-31b-it|Gemma 4 31B
    gemma-4-26b-a4b-it|Gemma 4 26B
    -gemini-3.7-flash|Gemini 3.7 Flash
    -gemini-3.5-flash|Gemini 3.5 Flash
    -gemini-2.5-pro|Gemini 2.5 Pro
    -gemini-2.5-flash|Gemini 2.5 Flash
    -gemini-2.5-flash-lite|Gemini 2.5 Flash-Lite`) },
  { id: 'qwen', name: 'Qwen', maker: 'Alibaba Cloud', models: list(`
    qwen4-max|Qwen4 Max
    qwen4-35b-a3b|Qwen4 35B
    qwen3.8-max|Qwen3.8 Max
    qwen3.8-max-0902|Qwen3.8 Max 0902
    qwen3.8-flash|Qwen3.8 Flash
    qwen3.8-omni-flash|Qwen3.8 Omni Flash
    qwen3.8-2.4t-a95b|Qwen3.8 2.4T
    qwen3.8-27b|Qwen3.8 27B
    qwen3.7-max|Qwen3.7 Max
    qwen3.7-plus|Qwen3.7 Plus
    qwen3.7-flash|Qwen3.7 Flash
    qwen3.6-max-preview|Qwen3.6 Max
    qwen3.6-plus|Qwen3.6 Plus
    qwen3.6-flash|Qwen3.6 Flash
    qwen3.6-35b-a3b|Qwen3.6 35B
    qwen3.6-27b|Qwen3.6 27B
    qwen3.5-plus|Qwen3.5 Plus
    qwen3.5-flash|Qwen3.5 Flash
    qwen3.5-122b-a10b|Qwen3.5 122B
    qwen3.5-35b-a3b|Qwen3.5 35B
    qwen3.5-27b|Qwen3.5 27B
    qwen3-coder-next|Qwen3 Coder Next`) },
  { id: 'grok', name: 'Grok', maker: 'xAI', key: /^xai-/, models: list(`
    grok-4.7|Grok 4.7
    grok-4.6|Grok 4.6
    grok-4.5|Grok 4.5
    grok-4.3|Grok 4.3
    grok-4.20-reasoning|Grok 4.20 Reasoning
    grok-4.20-non-reasoning|Grok 4.20
    grok-4.20-multi-agent|Grok 4.20 Multi-agent`) },
  { id: 'deepseek', name: 'DeepSeek', maker: 'DeepSeek', models: list(`
    deepseek-v4.1-flash|DeepSeek V4.1 Flash
    deepseek-v4-pro|DeepSeek V4 Pro
    deepseek-v4-flash|DeepSeek V4 Flash
    deepseek-v3.2|DeepSeek V3.2
    deepseek-v3.1|DeepSeek V3.1
    deepseek-r1|DeepSeek R1`) },
  { id: 'mistral', name: 'Mistral', maker: 'Mistral AI', models: list(`
    mistral-large-4|Mistral Large 4
    mistral-5-flash|Mistral 5 Flash
    mistral-5-nano|Mistral 5 Nano
    mistral-small|Mistral Small 4
    ministral-14b|Ministral 3 14B
    ministral-8b|Ministral 3 8B
    ministral-3b|Ministral 3 3B
    -mistral-medium-3-5|Mistral Medium 3.5
    -mistral-large-2512|Mistral Large 3
    -codestral-2508|Codestral`) },
  { id: 'meta', name: 'Meta', maker: 'Muse, Llama', models: list(`
    muse-spark-1.3|Muse Spark 1.3
    muse-spark-1.2|Muse Spark 1.2
    muse-spark-1.1|Muse Spark 1.1
    muse-ember-1.1|Muse Ember 1.1
    muse-ember|Muse Ember
    muse-wonder-1.0|Muse Wonder 1.0
    muse-glimmer-1.5|Muse Glimmer 1.5
    muse-glimmer-30b|Muse Glimmer 30B
    llama-4-maverick|Llama 4 Maverick
    llama-4-scout|Llama 4 Scout
    llama-3.3-70b|Llama 3.3 70B
    llama-3.1-70b|Llama 3.1 70B
    llama-3.1-8b|Llama 3.1 8B`) },
  { id: 'kimi', name: 'Kimi', maker: 'Moonshot AI', models: list(`
    kimi-k3.2-flash|Kimi K3.2 Flash
    kimi-k3.1-pro|Kimi K3.1 Pro
    kimi-k3|Kimi K3
    kimi-k2.6|Kimi K2.6
    kimi-k2.5|Kimi K2.5`) },
  { id: 'glm', name: 'GLM', maker: 'Z.ai', models: list(`
    glm-5.4|GLM-5.4
    glm-5.3|GLM-5.3
    glm-5.3-flash|GLM-5.3 Flash
    glm-5.2|GLM-5.2
    glm-5.1|GLM-5.1
    glm-5|GLM-5
    glm-5-turbo|GLM-5 Turbo
    glm-4.7|GLM-4.7
    glm-4.7-flash|GLM-4.7 Flash
    glm-4.6|GLM-4.6
    glm-4.5|GLM-4.5
    glm-4.5-air|GLM-4.5 Air`) },
  { id: 'minimax', name: 'MiniMax', maker: 'MiniMax', models: list(`
    minimax-m4|MiniMax M4
    minimax-m3.1-flash|MiniMax M3.1 Flash
    minimax-m3|MiniMax M3
    minimax-m2.5|MiniMax M2.5
    minimax-m2.1|MiniMax M2.1`) },
  { id: 'cohere', name: 'Cohere', maker: 'Cohere', models: list('command-a|Command A') },
  { id: 'nova', name: 'Amazon Nova', maker: 'Amazon', models: list(`
    nova-2-lite|Nova 2 Lite
    nova-pro|Nova Pro
    nova-lite|Nova Lite
    nova-micro|Nova Micro`) },
  { id: 'nvidia', name: 'Nemotron', maker: 'NVIDIA', key: /^nvapi-/, models: list(`
    nemotron-3.5-lightning|Nemotron 3.5 Lightning
    nemotron-3.5-super-vl|Nemotron 3.5 Super VL
    nemotron-3-ultra-550b-a55b|Nemotron 3 Ultra
    nemotron-3-super-120b-a12b|Nemotron 3 Super`) },
  { id: 'perplexity', name: 'Perplexity', maker: 'Perplexity', key: /^pplx-/, models: list('sonar|Sonar') },
];
export const providerOf = (id: string) => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];
/** Name of a model; one that the user wrote by hand is its own name. */
export const modelName = (provider: string, id: string) => providerOf(provider).models.find((m) => m.id === id)?.name ?? id;
