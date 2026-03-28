/** A function that takes arguments and returns a Promise of a result. */
type ActionFn<Args, Result> = (args: Args) => Promise<Result>;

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
 * Determines whether retrying should stop.
 * @param maxRetries - Maximum number of allowed retries.
 * @param attempt - Current attempt number (0-indexed).
 * @returns `true` if no more retries should be made.
 */
const shouldHalt = (maxRetries: number, attempt: number) =>
  attempt >= maxRetries;

/**
 * Recursively invokes an action, retrying on failure until the max retries limit is reached.
 * @param maxRetries - Maximum number of retries.
 * @param action - The async action to invoke.
 * @param args - Arguments to pass to the action.
 * @param attempt - Current attempt number (0-indexed).
 * @returns A Promise that resolves with the action result or rejects after exhausting retries.
 */
const invokeAction = async <Args, Result>(
  maxRetries: number,
  action: ActionFn<Args, Result>,
  args: Args,
  attempt: number
): Promise<Result> => {
  return await action(args).catch((err) => {
    return shouldHalt(maxRetries, attempt)
      ? Promise.reject(err)
      : invokeAction(maxRetries, action, args, attempt + 1);
  });
};

/**
 * Creates a retry wrapper around an async action.
 * @param maxRetries - Maximum number of retry attempts.
 * @param action - The async action to wrap.
 * @returns A function that accepts action arguments and retries on failure.
 */
const retry =
  <Args, Result>(maxRetries: number, action: ActionFn<Args, Result>) =>
  (args: Args) =>
    invokeAction(maxRetries, action, args, 0);

const invokeBuyService = (percent: number) => failWhen(percent);

const invokeBuyServiceWithResult = retry<number, string>(
  1_000,
  invokeBuyService
);

invokeBuyServiceWithResult(0.999).then(console.log).catch(console.error);

export { retry };
