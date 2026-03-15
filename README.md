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

### `@withRetry` Decorator

A TypeScript decorator for async functions that encapsulates retry + backoff + jitter logic declaratively.

```ts
class PaymentService {
  @withRetry({
    maxAttempts: 4,
    backoff: 'exponential',
    jitter: true,
    retryOn: [503, 429],
  })
  async charge(amount: number): Promise<Receipt> {
    // HTTP call to payment gateway
  }
}
```

### Options

| Option | Type | Description |
|---|---|---|
| `maxAttempts` | `number` | Maximum number of attempts |
| `backoff` | `'fixed' \| 'linear' \| 'exponential'` | Backoff strategy |
| `baseDelay` | `number` | Base delay in ms (default: `500`) |
| `maxDelay` | `number` | Max delay cap in ms (default: `30000`) |
| `jitter` | `boolean` | Enable jitter (default: `false`) |
| `retryOn` | `number[] \| ((err) => boolean)` | Which errors trigger a retry |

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
