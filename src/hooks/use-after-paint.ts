import { useEffect, useState } from 'react';
import { afterPaint } from '@/lib/after-paint';

/** Gates nonessential queries without holding up the page's first render. */
export function useAfterPaint() {
  const [ready, setReady] = useState(false);
  useEffect(() => afterPaint(() => setReady(true)), []);
  return ready;
}