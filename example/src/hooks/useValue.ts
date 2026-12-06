import { useSyncExternalStore } from "react";

import type { ObservableValue } from "types/ObservableValue";

/** Reads an observable value, and re-renders when it changes. */
export const useValue = <TValue>(value: ObservableValue<TValue>): TValue =>
  useSyncExternalStore(value.subscribe, value.get);
