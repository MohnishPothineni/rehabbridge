# Nebius Token Factory and NVIDIA Nemotron API Reference

> Source: https://nebius.com / Nebius Token Factory docs (via search summaries collected in session)
> Collected: 2026-12-26
> Published: Unknown

## Endpoint and Authentication

- OpenAI-compatible base URL: `https://api.tokenfactory.nebius.com/v1/`
- Authentication: `Authorization: Bearer <NEBIUS_API_KEY>` (or `api_key=os.environ.get("NEBIUS_API_KEY")` with the official `openai` Python package).
- Verify exact live model slugs by querying:
  `GET https://api.tokenfactory.nebius.com/v1/models`

## NVIDIA Nemotron 3.5 Super VL

- Model identifiers referenced across docs: `nvidia/nemotron-3.5-super-vl-120b-a12b`, `nvidia/Nemotron-3.5-Super-VL`, `nebius/nvidia/Nemotron-3.5-Super-VL` (verify exact active slug on Token Factory `GET /v1/models`).
- Architecture: 120B total parameters with 12B active parameters per token (Mixture-of-Experts hybrid Transformer-Mamba architecture; one Nebius page also rounds total size as ~121B).
- Context window: up to 1,000,000 tokens (1M).
- Modalities: multimodal input (text, image, video); text output.
- Capabilities: visual understanding, document intelligence, web research, complex reasoning, coding, tool calling, and structured outputs for agentic workflows.
- Deployment options: public serverless endpoint (pay-per-token) and dedicated GPU endpoints.
- Serverless pricing (typical): $0.30 per 1M input tokens, $0.06 per 1M cached input tokens, and $0.90 per 1M output tokens.
- Recommended sampling noted for reasoning behavior: `temperature=1.0`, `top_p=0.95`.

## Other NVIDIA Nemotron Models on Nebius Token Factory

- `nvidia/Nemotron-3.5-Lightning` (`nebius/nvidia/Nemotron-3_5-Lightning`): compute-efficient reasoning and fast instruction-following.
- `nvidia/Nemotron-3-Super` (`nebius/nvidia/nemotron-3-super-120b-a12b`): 120B hybrid MoE (12B active) for multi-agent systems and analytical/reasoning workflows.
- `nvidia/Nemotron-3-Ultra` (`nebius/nvidia/Nemotron-3-Ultra-550b-a55b`): 550B hybrid MoE (55B active) for heavy autonomous agents and deep research.
- `nvidia/Nemotron-3-Nano` (`nebius/nvidia/NVIDIA-Nemotron-3-Nano-30B-A3B`): 30B MoE (3B active) for efficient reasoning and multilingual RAG.

## Multimodal Python SDK Payload Pattern

```python
import os
from openai import OpenAI

client = OpenAI(
    base_url="https://api.tokenfactory.nebius.com/v1/",
    api_key=os.environ.get("NEBIUS_API_KEY"),
)

response = client.chat.completions.create(
    model="nvidia/nemotron-3.5-super-vl-120b-a12b",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "Analyze this image and describe key findings."},
                {"type": "image_url", "image_url": {"url": "https://example.com/frame.jpg"}},
            ],
        }
    ],
    temperature=1.0,
    top_p=0.95,
    max_tokens=1500,
)
```

- `image_url.url` supports both HTTP URLs and base64 data URLs.
