from typing import List, Optional
from openai import OpenAI

# ==============================
# ---------- LLM CLIENT --------
# ==============================

def get_client(base_url: str, api_key: str) -> OpenAI:
    return OpenAI(base_url=base_url, api_key=api_key)

# NEW: Client for the Guardrail model
def get_guard_client(base_url: str, api_key: str) -> OpenAI:
    return OpenAI(base_url=base_url, api_key=api_key)

def oai_chat(client: OpenAI, system: str, user: str, model: str, temperature=0.2, max_tokens=512) -> str:
    resp = client.chat.completions.create(
        model=model,
        temperature=temperature,
        max_tokens=max_tokens,
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
    )
    return (resp.choices[0].message.content or "").strip()

# NEW: Chat function for the Guardrail model
def guard_chat(client: OpenAI, system: str, user: str, model: str, temperature=0.0, max_tokens=300) -> str:
    resp = client.chat.completions.create(
        model=model,
        temperature=temperature,
        max_tokens=max_tokens,
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
    )
    return (resp.choices[0].message.content or "").strip()

def oai_embed(client: OpenAI, model: str, texts: List[str]) -> Optional[List[List[float]]]:
    try:
        resp = client.embeddings.create(model=model, input=texts)
        return [d.embedding for d in resp.data]
    except Exception:
        return None