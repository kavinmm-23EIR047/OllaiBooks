import * as React from 'react';

/** A function whose identity never changes but which always runs the latest code. */
export function useStable<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = React.useRef(fn);
  ref.current = fn;
  return React.useCallback((...args: A) => ref.current(...args), []);
}

const changed = (a: React.DependencyList, b: React.DependencyList) => a.length !== b.length || a.some((value, i) => !Object.is(value, b[i]));

/**
 * useMemo that is worked out only when something reads it. Reports over every
 * saved bill used to be recalculated after each sale, even on the billing screen.
 */
export function useLazy<T>(make: () => T, deps: React.DependencyList): () => T {
  const cell = React.useRef<{ deps: React.DependencyList; read: () => T } | null>(null);
  if (!cell.current || changed(cell.current.deps, deps)) {
    let done = false;
    let value: T;
    cell.current = { deps, read: () => { if (!done) { value = make(); done = true; } return value; } };
  }
  return cell.current.read;
}

/** useMemo that only recalculates while `active` (the screen using it is open). */
export function useMemoWhile<T>(active: boolean, make: () => T, deps: React.DependencyList, idle: T): T {
  const cell = React.useRef<{ deps: React.DependencyList; value: T } | null>(null);
  if (active && (!cell.current || changed(cell.current.deps, deps))) cell.current = { deps, value: make() };
  return cell.current ? cell.current.value : idle;
}
