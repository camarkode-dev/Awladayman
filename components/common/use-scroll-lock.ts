'use client';

import { useEffect } from 'react';

type ScrollLockOptions = {
  enabled: boolean;
};

type ScrollLockSnapshot = {
  bodyOverflow: string;
  bodyOverscroll: string;
  htmlOverflow: string;
  htmlOverscroll: string;
};

type ScrollLockState = {
  count: number;
  snapshot: ScrollLockSnapshot | null;
};

const globalScrollLock = globalThis as typeof globalThis & {
  __scrollLockState?: ScrollLockState;
};

function getScrollLockState(): ScrollLockState {
  if (!globalScrollLock.__scrollLockState) {
    globalScrollLock.__scrollLockState = { count: 0, snapshot: null };
  }
  return globalScrollLock.__scrollLockState;
}

export function useScrollLock({ enabled }: ScrollLockOptions) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const { body, documentElement } = document;
    const state = getScrollLockState();

    if (state.count === 0) {
      state.snapshot = {
        bodyOverflow: body.style.overflow,
        bodyOverscroll: body.style.overscrollBehavior,
        htmlOverflow: documentElement.style.overflow,
        htmlOverscroll: documentElement.style.overscrollBehavior,
      };

      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
      documentElement.style.overflow = 'hidden';
      documentElement.style.overscrollBehavior = 'none';
    }

    state.count += 1;

    return () => {
      const currentState = getScrollLockState();
      currentState.count = Math.max(0, currentState.count - 1);

      if (currentState.count === 0 && currentState.snapshot) {
        body.style.overflow = currentState.snapshot.bodyOverflow;
        body.style.overscrollBehavior = currentState.snapshot.bodyOverscroll;
        documentElement.style.overflow = currentState.snapshot.htmlOverflow;
        documentElement.style.overscrollBehavior = currentState.snapshot.htmlOverscroll;
        currentState.snapshot = null;
      }
    };
  }, [enabled]);
}
