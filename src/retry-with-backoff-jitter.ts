/** A function that takes arguments and returns a Promise of a result. */
type ActionFn<Args, Result> = (args: Args) => Promise<Result>;

/** Configuration for the retry-with-backoff-and-jitter strategy. */
interface ConfigArgs {
  /** Maximum number of retry attempts. */
  maxRetries: number;
  /** Initial delay in milliseconds before the first retry. */
  minDelay: number;
  /** Maximum delay in milliseconds between retries. */
  maxDelay: number;
  /** Exponential backoff multiplier applied per attempt. */
  factor: number;
  /** Whether to add random jitter to the backoff delay. */
  jitter: boolean;
}

/**
 * Simulates an action that fails based on a probability threshold.
 * @param percent - Failure probability between 0 and 1.
 * @returns A resolved Promise on success, or a rejected Promise on failure.
 */
const failWhen = (percent: number) => {
  console.log(`I have ${percent * 100}% to fail`);

  return Math.random() < percent
    ? Promise.reject(new Error('It fall'))
    : Promise.resolve('It works');
};

/**
 * Returns a Promise that resolves after a given number of milliseconds.
 * @param time - Delay duration in milliseconds.
 */
const delay = (time: number) =>
  new Promise((resolve) => setTimeout(resolve, time));

/**
 * Determines whether retrying should stop.
 * @param maxRetries - Maximum number of allowed retries.
 * @param attempt - Current attempt number (0-indexed).
 * @returns `true` if no more retries should be made.
 */
const shouldHalt = (maxRetries: number, attempt: number): boolean =>
  attempt >= maxRetries;

/**
 * Returns a random integer between `min` and `max` (inclusive).
 * @param min - Lower bound.
 * @param max - Upper bound.
 * @returns A random integer in the range [min, max].
 */
const randomBetween = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1) + max);

/**
 * Applies full jitter to a backoff delay by returning a random value in [0, backoff].
 * @param backoff - Base backoff delay in milliseconds.
 * @returns A random delay between 0 and `backoff` milliseconds.
 */
const addJitter = (backoff: number) => {
  return randomBetween(0, backoff);
};

/**
 * Calculates the backoff delay for a given attempt, optionally applying jitter.
 * @param config - Retry configuration.
 * @param attempt - Current attempt number (0-indexed).
 * @returns Delay in milliseconds, capped at `config.maxDelay`, with optional jitter.
 */
const calculateBackoff = (config: ConfigArgs, attempt: number): number => {
  const attemptBackoff = config.minDelay * config.factor ** attempt;

  const backoff = Math.min(attemptBackoff, config.maxDelay);

  const jitteredBackoff = config.jitter ? addJitter(backoff) : backoff;

  return jitteredBackoff;
};

/**
 * Recursively invokes an action with exponential backoff and optional jitter between retries.
 * @param config - Retry, backoff, and jitter configuration.
 * @param action - The async action to invoke.
 * @param args - Arguments to pass to the action.
 * @param attempt - Current attempt number (0-indexed).
 * @returns A Promise that resolves with the action result or rejects after exhausting retries.
 */
const invokeAction = async <Args, Result>(
  config: ConfigArgs,
  action: ActionFn<Args, Result>,
  args: Args,
  attempt: number
): Promise<Result> => {
  return await action(args).catch((err) => {
    return shouldHalt(config.maxRetries, attempt)
      ? Promise.reject(err)
      : delay(calculateBackoff(config, attempt)).then(() =>
          invokeAction(config, action, args, attempt + 1)
        );
  });
};

/**
 * Creates a retry wrapper with exponential backoff and optional jitter around an async action.
 * @param config - Retry, backoff, and jitter configuration.
 * @param action - The async action to wrap.
 * @returns A function that accepts action arguments and retries with backoff+jitter on failure.
 */
const retryWithBackoffJitter =
  <Args, Result>(config: ConfigArgs, action: ActionFn<Args, Result>) =>
  (args: Args) =>
    invokeAction(config, action, args, 0);

const invokeBuyService = (percent: number) => failWhen(percent);

const invokeBuyServiceWithResult = retryWithBackoffJitter<number, string>(
  { maxRetries: 10, minDelay: 10, maxDelay: 1_000, factor: 2, jitter: true },
  invokeBuyService
);

invokeBuyServiceWithResult(0.7).then(console.log).catch(console.error);

export { retryWithBackoffJitter };
