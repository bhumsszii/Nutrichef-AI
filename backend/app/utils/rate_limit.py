"""Tiny in-memory sliding-window rate limiter for auth endpoints.
NOTE: per-process only. For multiple workers/instances swap the dict for Redis."""
import time
from collections import defaultdict, deque

from fastapi import Request

from app.config import get_settings
from app.utils.errors import AppError


class RateLimiter:
    def __init__(self, limit: int, window_seconds: int = 60):
        self.limit = limit
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def __call__(self, request: Request) -> None:
        if not get_settings().rate_limit_enabled:
            return
        key = request.client.host if request.client else "unknown"
        now = time.monotonic()
        q = self._hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit:
            raise AppError(429, "rate_limited", "Too many attempts. Please wait a minute and try again.")
        q.append(now)
