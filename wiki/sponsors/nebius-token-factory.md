# Nebius Token Factory

> Sources: Nebius Token Factory Docs, Unknown
> Raw: [nebius-token-factory-nemotron-api.md](../../raw/sponsors/nebius-token-factory-nemotron-api.md)
> Updated: 2026-12-26

## Overview

Nebius Token Factory exposes an OpenAI-compatible inference API at `https://api.tokenfactory.nebius.com/v1/` authenticated with `NEBIUS_API_KEY`. Live active model IDs can be verified directly via `GET https://api.tokenfactory.nebius.com/v1/models`.

## NVIDIA Nemotron 3.5 Super VL

- Referenced identifiers: `nvidia/nemotron-3.5-super-vl-120b-a12b`, `nvidia/Nemotron-3.5-Super-VL`, `nebius/nvidia/Nemotron-3.5-Super-VL` (verify the active slug against `GET /v1/models`).
- Architecture: 120B total parameters with 12B active parameters per token (hybrid Transformer-Mamba Mixture-of-Experts; one page rounds total size as ~121B).
- Context window: up to 1,000,000 tokens (1M).
- Modalities: text, image, and video inputs; text output.
- Capabilities: visual understanding, document intelligence, web research, complex reasoning, coding, tool calling, and structured outputs.
- Serverless pricing: $0.30 per 1M input tokens, $0.06 per 1M cached input tokens, and $0.90 per 1M output tokens. Dedicated GPU endpoints are also offered.
- Recommended sampling noted for reasoning: `temperature=1.0` and `top_p=0.95`.

## Other Nemotron Models

- `nvidia/Nemotron-3.5-Lightning` (`nebius/nvidia/Nemotron-3_5-Lightning`): compute-efficient reasoning and fast instruction-following.
- `nvidia/Nemotron-3-Super` (`nebius/nvidia/nemotron-3-super-120b-a12b`): 120B MoE (12B active) for multi-agent and analytical workflows.
- `nvidia/Nemotron-3-Ultra` (`nebius/nvidia/Nemotron-3-Ultra-550b-a55b`): 550B MoE (55B active) for heavy autonomous agents and deep research.
- `nvidia/Nemotron-3-Nano` (`nebius/nvidia/NVIDIA-Nemotron-3-Nano-30B-A3B`): 30B MoE (3B active) for efficient reasoning and multilingual RAG.

## Multimodal Request Format

Use the official `openai` Python SDK with `content` array blocks containing `{"type": "text", ...}` and `{"type": "image_url", "image_url": {"url": ...}}`. The image URL field accepts HTTP URLs or base64 data URLs.

## See Also

- [Nebius AI Builder Hackathon](../hackathon/nebius-ai-builder-hackathon.md)
- [Nebius AI Cloud](nebius-ai-cloud.md)
