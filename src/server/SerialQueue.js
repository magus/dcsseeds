// USAGE
//
//   const queue = new SerialQueue();
//
//   // only one runs at a time, in the order they were added
//   await Promise.all([
//     queue.run(() => save(first)),
//     queue.run(() => save(second)),
//   ]);

export function SerialQueue() {
  let last = Promise.resolve();

  return { run };

  function run(fn) {
    const result = last.then(fn);

    // an error is only for the caller of this `run`, the queue keeps going
    last = result.catch(() => {});

    return result;
  }
}
