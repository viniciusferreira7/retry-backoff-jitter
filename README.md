# Retry, Backoff & Jitter in TypeScript

> 🚧 **WIP** — Work in Progress

A study project on resilient communication in distributed systems, implementing **Retry**, **Backoff**, and **Jitter** patterns in TypeScript via a decorator for async functions.

---

## Concepts

### Retry
Retrying a failed operation caused by transient failures (timeout, temporary unavailability, rate limiting). The goal is to increase availability without manual intervention.

**When to apply:** temporary and predictable errors — never for business logic errors (e.g. 404, 422).

### Backoff
Progressively increasing the delay between attempts to avoid overwhelming a struggling service.

- **Fixed:** constant interval between attempts
- **Linear:** interval grows linearly (1s, 2s, 3s...)
- **Exponential:** interval doubles each attempt (1s, 2s, 4s, 8s...) — most common in production

**When to apply:** always alongside retry to prevent the _thundering herd_ problem.

### Jitter
Adds randomness to the backoff interval to spread out simultaneous retries from multiple clients, avoiding contention and synchronized spikes on the server.

- **Full Jitter:** `random(0, backoff)`
- **Equal Jitter:** `backoff/2 + random(0, backoff/2)`
- **Decorrelated Jitter:** based on the previous delay

**When to apply:** in environments with multiple concurrent clients (microservices, parallel workers).

---

## Implementation

### `retry` — `src/retry.ts`

Basic retry with no delay. Retries immediately up to `maxRetries` times.

```ts
const result = retry<number, string>(1_000, invokeBuyService);

result(0.999).then(console.log).catch(console.error);
```

### `retryWithBackoff` — `src/retry-with-backoff.ts`

Retry with exponential backoff. Waits `minDelay * factor^attempt` ms between attempts, capped at `maxDelay`.

```ts
const result = retryWithBackoff<number, string>(
  { maxRetries: 10, minDelay: 100, maxDelay: 1_000, factor: 2 },
  invokeBuyService
);

result(0.5).then(console.log).catch(console.error);
```

### `retryWithBackoffJitter` — `src/retry-with-backoff-jitter.ts`

Retry with exponential backoff and optional jitter. When `jitter: true`, applies **full jitter** — the delay becomes a random value in `[0, backoff]` instead of the fixed exponential value — spreading retries across concurrent clients.

```ts
const result = retryWithBackoffJitter<number, string>(
  {
    maxRetries: 10,
    minDelay: 10,
    maxDelay: 1_000,
    factor: 2,
    jitter: true,
    isTransientError(error) {
      return isTransientStatus(error.code);
    },
  },
  invokeBuyService
);

result(0.5).then(console.log).catch(console.error);
```

### `ConfigArgs`

| Option | Type | Description |
|---|---|---|
| `maxRetries` | `number` | Maximum number of retry attempts |
| `minDelay` | `number` | Base delay in ms |
| `maxDelay` | `number` | Max delay cap in ms |
| `factor` | `number` | Exponential growth factor |
| `jitter` | `boolean` | Whether to add random jitter to the backoff delay (`retryWithBackoffJitter` only) |
| `isTransientError` | `(error: AppError) => boolean` | Predicate that classifies an error as retryable. Defaults to always `true` (`retryWithBackoffJitter` only) |

---

## When NOT to apply

- Validation or business rule errors (not transient)
- Non-idempotent operations without deduplication control
- When SLA constraints don't allow additional latency

---

## References

- [AWS - Exponential Backoff and Jitter](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/)
- [Google SRE Book - Handling Overload](https://sre.google/sre-book/handling-overload/)
- [Rocketseat](https://rocketseat.com.br)
