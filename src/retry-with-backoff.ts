type ActionFn<Args, Result> = (args: Args) => Promise<Result>;

interface ConfigArgs {
  maxRetries: number;
  minDelay: number;
  maxDelay: number;
  factor: number;
}

const failWhen = (percent: number) => {
  console.log(`I have ${100 - percent * 100}% to fail`);

  return Math.random() < percent
    ? Promise.reject(new Error('It fall'))
    : Promise.resolve('It works');
};

const delay = (time: number) =>
  new Promise((resolve) => setTimeout(resolve, time));

const shouldHalt = (maxRetries: number, attempt: number): boolean =>
  attempt >= maxRetries;

const calculateBackoff = (config: ConfigArgs, attempt: number): number => {
  const attemptBackoff = config.minDelay * config.factor ** attempt;

  const backoff = Math.min(attemptBackoff, config.maxDelay);

  return backoff;
};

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

const retryWithBackoff =
  <Args, Result>(config: ConfigArgs, action: ActionFn<Args, Result>) =>
  (args: Args) =>
    invokeAction(config, action, args, 0);

const invokeBuyService = (percent: number) => failWhen(percent);

const invokeBuyServiceWithResult = retryWithBackoff<number, string>(
  { maxRetries: 10, minDelay: 100, maxDelay: 1_000, factor: 2 },
  invokeBuyService
);

invokeBuyServiceWithResult(0.5).then(console.log).catch(console.error);

export { retryWithBackoff };
