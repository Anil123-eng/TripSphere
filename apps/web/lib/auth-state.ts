let listeners: (() => void)[] = [];

export const onAuthChange = (cb: () => void) => {
  listeners.push(cb);
  return () => {
    listeners = listeners.filter((l) => l !== cb);
  };
};

export const emitAuthChange = () => {
  listeners.forEach((cb) => cb());
};
