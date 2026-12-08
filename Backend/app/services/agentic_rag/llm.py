"""Language model for writing the final answer. Works with Groq or xAI Grok (both OpenAI-compatible).

Paste ONE key in Backend/.env (any of these names works):
    XAI_API_KEY=...      GROK_API_KEY=...      GROQ_API_KEY=...
The provider is detected from the key itself:
    gsk_...  -> Groq   (https://console.groq.com)
    xai-...  -> xAI Grok (https://console.x.ai)
Optional: LLM_PROVIDER=groq|xai, LLM_MODEL=<model id> (pin a model), LLM_BASE_URL=<url>.
If no key works the chatbot still answers by quoting the law books.

Groq limits every model to a number of tokens per minute, separately per model. When the preferred model is
rate-limited the next one in the chain is used straight away, so questions keep getting answered.
"""

from __future__ import annotations

import json
import logging
import os
import re
import threading
import time
from typing import Iterator, Optional

import httpx

logger = logging.getLogger(__name__)

PROVIDERS = {
    "groq": {
        "name": "Groq", "base": "https://api.groq.com/openai/v1",
        "prefer": ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"],
        "fallback": "openai/gpt-oss-120b",
        "chain": ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"],   # tried in this order when one is rate-limited
    },
    "xai": {"name": "xAI Grok", "base": "https://api.x.ai/v1", "prefer": [], "fallback": "grok-4.3", "chain": []},
}
_NOT_CHAT = re.compile(r"whisper|orpheus|guard|safeguard|embed|tts|speech|image|imagine|video|voice|vision|transcribe|allam", re.I)
_cache: dict = {"model": None, "at": 0.0}
_cooldown: dict[str, float] = {}   # model -> time until which it is skipped (it was rate-limited)
last_used: dict = {"model": None}   # the model that really answered last (may differ from the preferred one)
_lock = threading.Lock()
TIMEOUT = httpx.Timeout(connect=4.0, read=45.0, write=10.0, pool=5.0)   # a dead connection fails in 5 s, not 60 s


def api_key() -> str:
    for name in ("XAI_API_KEY", "GROK_API_KEY", "GROQ_API_KEY"):
        v = (os.environ.get(name) or "").strip()
        if v:
            return v
    return ""


def provider() -> str:
    forced = (os.environ.get("LLM_PROVIDER") or "").strip().lower()
    if forced in PROVIDERS:
        return forced
    k = api_key()
    if k.startswith("gsk_") or (os.environ.get("GROQ_API_KEY") or "").strip():
        return "groq"
    return "xai"


def base_url() -> str:
    return (os.environ.get("LLM_BASE_URL") or os.environ.get("XAI_BASE_URL") or PROVIDERS[provider()]["base"]).rstrip("/")


def available() -> bool:
    return bool(api_key())


def _version(model_id: str) -> tuple:
    return tuple(int(x) for x in re.findall(r"\d+", model_id)[:3]) or (0,)


def pick_model(force_refresh: bool = False) -> str:
    """LLM_MODEL / XAI_MODEL if set, else the best current chat model the key can use (cached for an hour)."""
    pinned = (os.environ.get("LLM_MODEL") or os.environ.get("XAI_MODEL") or "").strip()
    if pinned:
        return pinned
    cfg = PROVIDERS[provider()]
    with _lock:
        if _cache["model"] and not force_refresh and time.time() - _cache["at"] < 3600:
            return _cache["model"]
        chosen = cfg["fallback"]
        try:
            r = httpx.get(f"{base_url()}/models", headers={"Authorization": f"Bearer {api_key()}"}, timeout=10)
            if r.status_code == 200:
                ids = [m.get("id", "") for m in r.json().get("data", [])]
                chat_ids = [i for i in ids if i and not _NOT_CHAT.search(i)]
                first = next((p for p in cfg["prefer"] if p in chat_ids), None)
                if first:
                    chosen = first
                elif chat_ids:
                    pool = [i for i in chat_ids if i.startswith("grok-") and not re.search(r"fast|mini", i)] or chat_ids
                    chosen = max(pool, key=_version)
        except Exception as e:
            logger.info("Could not list models, using %s: %s", chosen, e)
        _cache.update(model=chosen, at=time.time())
        return chosen


def model_chain(first: Optional[str] = None) -> list[str]:
    """Models to try in order: the preferred one, then the others (each has its own rate limit).
    A model that was rate-limited a moment ago is moved to the end instead of being tried first again."""
    chain = [first or pick_model()]
    for m in PROVIDERS[provider()]["chain"]:
        if m not in chain:
            chain.append(m)
    now = time.time()
    ready = [m for m in chain if _cooldown.get(m, 0) <= now]
    return ready + [m for m in chain if m not in ready]


def _rate_limited(model: str, r: httpx.Response) -> None:
    """Remember that this model said 'too many requests' so the next questions skip it for a short while."""
    try:
        wait = float(r.headers.get("retry-after", "20"))
    except ValueError:
        wait = 20.0
    _cooldown[model] = time.time() + min(max(wait, 5.0), 60.0)


def _strip_reasoning(text: str) -> str:
    return re.sub(r"<think>.*?</think>", "", text or "", flags=re.S).strip()


def _payload(model: str, messages: list[dict], temperature: float, max_tokens: int, stream: bool) -> dict:
    payload: dict = {"model": model, "messages": messages, "temperature": temperature, "max_tokens": max_tokens, "stream": stream}
    if provider() == "groq":
        if "gpt-oss" in model:
            payload["reasoning_effort"] = "low"   # keep the hidden reasoning short so answers are fast
        elif "qwen" in model:
            payload["reasoning_effort"] = "none"
    return payload


def _headers() -> dict:
    return {"Authorization": f"Bearer {api_key()}", "Content-Type": "application/json"}


def chat(
    messages: list[dict], temperature: float = 0.1, max_tokens: int = 1100, client: Optional[httpx.Client] = None,
    model: Optional[str] = None, retry: bool = True, chain: bool = True,
) -> str:
    """One-shot chat request. If a model is rate-limited or down, the next model in the chain is tried at once."""
    own = client is None
    client = client or httpx.Client(timeout=TIMEOUT)
    models = model_chain(model) if chain else [model or pick_model()]
    last: Optional[Exception] = None
    try:
        for m in models:
            payload = _payload(m, messages, temperature, max_tokens, stream=False)
            for _ in range(2 if retry else 1):
                try:
                    r = client.post(f"{base_url()}/chat/completions", json=payload, headers=_headers())
                except (httpx.ConnectTimeout, httpx.ConnectError, httpx.ReadTimeout) as e:
                    last = e
                    continue
                if r.status_code == 400 and "reasoning_effort" in payload:
                    payload.pop("reasoning_effort")   # this model does not take the setting
                    continue
                if r.status_code in (404, 410, 413, 429, 500, 502, 503):
                    if r.status_code == 429:
                        _rate_limited(m, r)
                    last = httpx.HTTPStatusError(f"{m}: HTTP {r.status_code}", request=r.request, response=r)
                    logger.info("model %s unavailable (HTTP %s): trying the next one", m, r.status_code)
                    break
                r.raise_for_status()
                last_used["model"] = m
                return _strip_reasoning(r.json()["choices"][0]["message"].get("content") or "")
        raise last or RuntimeError("no model answered")
    finally:
        if own:
            client.close()


def describe() -> dict:
    if not available():
        return {"provider": None, "model": None}
    return {"provider": PROVIDERS[provider()]["name"], "model": _cache["model"] or "auto (best available)"}


def chat_stream(messages: list[dict], temperature: float = 0.1, max_tokens: int = 1100) -> Iterator[str]:
    """Stream the reply piece by piece. If the preferred model is rate-limited, the next model is used before the
    first word is sent. Raises when no model answers."""
    last: Optional[Exception] = None
    for m in model_chain():
        try:
            with httpx.stream(
                "POST", f"{base_url()}/chat/completions", json=_payload(m, messages, temperature, max_tokens, stream=True),
                headers=_headers(), timeout=TIMEOUT,
            ) as r:
                if r.status_code != 200:
                    r.read()
                    if r.status_code == 429:
                        _rate_limited(m, r)
                    last = httpx.HTTPStatusError(f"{m}: HTTP {r.status_code}", request=r.request, response=r)
                    logger.info("model %s unavailable (HTTP %s): trying the next one", m, r.status_code)
                    continue
                for line in r.iter_lines():
                    if not line or not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        return
                    try:
                        delta = json.loads(data)["choices"][0]["delta"].get("content")
                    except (ValueError, KeyError, IndexError):
                        continue
                    if delta:
                        last_used["model"] = m
                        yield delta
                return
        except (httpx.ConnectTimeout, httpx.ConnectError, httpx.ReadTimeout) as e:
            last = e
            continue
    raise last or RuntimeError("no model answered")
