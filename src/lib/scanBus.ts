/** Hands a scanned code from the scanner screen back to the screen that opened it. */
type Listener = (code: string) => void;
let listener: Listener | null = null;

export const scanBus = {
  listen(fn: Listener): () => void {
    listener = fn;
    return () => { if (listener === fn) listener = null; };
  },
  emit(code: string) {
    listener?.(code);
  },
};
