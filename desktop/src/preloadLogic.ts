/**
 * Pure subscription helper for Electron preload IPC bridges.
 * Prevents stale initial snapshots from overwriting newer live events,
 * ignores late snapshots after unsubscribe, and swallows snapshot rejections.
 */
export interface PreloadIpcLike {
  on(channel: string, listener: (_e: unknown, ...args: unknown[]) => void): void;
  removeListener(channel: string, listener: (_e: unknown, ...args: unknown[]) => void): void;
  invoke(channel: string): Promise<unknown>;
}

export function subscribeWithSnapshot<RSnap>(
  ipc: PreloadIpcLike,
  eventChannel: string,
  snapshotChannel: string,
  onLive: (args: unknown[]) => void,
  onSnapshot: (snap: RSnap) => void,
): () => void {
  let active = true;
  let gotLive = false;
  const handler = (_e: unknown, ...args: unknown[]) => {
    if (!active) return;
    gotLive = true;
    onLive(args);
  };
  ipc.on(eventChannel, handler);
  void ipc.invoke(snapshotChannel)
    .then((snap) => {
      if (!active || gotLive || snap == null) return;
      onSnapshot(snap as RSnap);
    })
    .catch(() => { /* ignore snapshot failure during startup/shutdown */ });
  return () => {
    active = false;
    ipc.removeListener(eventChannel, handler);
  };
}
