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
  /** Predicate that classifies an error as transient (retryable). Defaults to always `true`. */
  isTransientError: (error: AppError) => boolean;
}

/** Custom error class that carries an HTTP status code. */
class AppError extends Error {
  code: number;

  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

/**
 * Creates an `AppError` from a code and message.
 * @param code - HTTP status code.
 * @param message - Error message.
 * @returns A new `AppError` instance.
 */
const createError = ({
  code,
  message,
}: {
  code: number;
  message: string;
}): AppError => {
  const error = new AppError(code, message);

  return error;
};

/**
 * Simulates an action that fails based on a probability threshold.
 * @param percent - Failure probability between 0 and 1.
 * @returns A resolved Promise on success, or a rejected Promise on failure.
 */
const failWhen = (percent: number): Promise<string> => {
  console.log(`I have ${percent * 100}% to fail`);

  return Math.random() < percent
    ? Promise.reject(createError({ code: 504, message: 'Gateway timeout' }))
    : Promise.resolve('It works');
};

/** Fallback transient error handler that treats every error as retryable. */
const defaultTransientErrorHandler = (_error: unknown) => true;

/**
 * Returns a Promise that resolves after a given number of milliseconds.
 * @param time - Delay duration in milliseconds.
 */
const delay = (time: number) =>
  new Promise((resolve) => setTimeout(resolve, time));

/**
 * Determines whether retrying should stop.
 * @param config - Retry configuration, including the transient error predicate.
 * @param attempt - Current attempt number (0-indexed).
 * @param error - The error thrown by the last attempt.
 * @returns `true` if the error is non-transient or the retry limit has been reached.
 */
const shouldHalt = (
  { isTransientError = defaultTransientErrorHandler, ...config }: ConfigArgs,
  attempt: number,
  error: AppError
): boolean => {
  return !isTransientError(error) || attempt >= config.maxRetries;
};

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
const invokeAction = async <FunctionArgs, Result>(
  config: ConfigArgs,
  action: ActionFn<FunctionArgs, Result>,
  args: FunctionArgs,
  attempt: number
): Promise<Result> => {
  return await action(args).catch((err) => {
    return shouldHalt(config, attempt, err)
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
  <FunctionArgs, Result>(
    config: ConfigArgs,
    action: ActionFn<FunctionArgs, Result>
  ) =>
  (args: FunctionArgs) =>
    invokeAction(config, action, args, 0);

/** HTTP status codes that indicate a transient (retryable) error. */
export const TRANSIENT_HTTP_STATUS = [
  408, // Request Timeout
  429, // Too Many Requests
  500, // Internal Server Error (às vezes é transient)
  502, // Bad Gateway
  503, // Service Unavailable
  504, // Gateway Timeout
];

/**
 * Returns `true` if the given HTTP status code is considered transient.
 * @param status - HTTP status code to check.
 */
const isTransientStatus = (status: number): boolean => {
  return TRANSIENT_HTTP_STATUS.includes(status);
};

const invokeBuyService = (percent: number): Promise<string> => {
  return failWhen(percent);
};

const invokeBuyServiceWithResult = retryWithBackoffJitter<number, string>(
  {
    maxRetries: 5,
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

invokeBuyServiceWithResult(0.7).then(console.log).catch(console.error);

export { retryWithBackoffJitter };
