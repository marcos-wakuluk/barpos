import { useEffect, useState } from 'react';
import type { Heartbeat } from '@contracts/dto/system.dto.js';
import { onEvent } from '../lib/ipc.js';

/** Suscripcion al latido del proceso principal. Prueba el canal de push. */
export const useHeartbeat = (): Heartbeat | null => {
  const [heartbeat, setHeartbeat] = useState<Heartbeat | null>(null);

  useEffect(() => onEvent('system.heartbeat', setHeartbeat), []);

  return heartbeat;
};
