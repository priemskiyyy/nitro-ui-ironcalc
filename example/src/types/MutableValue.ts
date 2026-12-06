import type { ObservableValue } from "types/ObservableValue";

/**
 * An observable value that can be set: setting it tells its listeners, and re-renders
 * only the components that read it. Setting the value it already has does nothing.
 */
export type MutableValue<TValue> = ObservableValue<TValue> & {
  set: (value: TValue) => void;
};
