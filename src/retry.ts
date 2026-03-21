type ActionFn<Args, Result> = (args: Args) => Promise<Result>;

const failWhen = (percent: number) => {
  console.log(`I have ${100 - percent * 100}% to fail`);

  return Math.random() < percent
    ? Promise.reject(new Error('It fall'))
    : Promise.resolve('It works');
};

const shouldHalt = (maxRetries: number, attempt: number) =>
  attempt >= maxRetries;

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
