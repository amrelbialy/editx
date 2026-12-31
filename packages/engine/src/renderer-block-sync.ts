interface BlockSyncBatch {
  refreshGroupContext?: () => void;
  renderFrame?: () => void;
}

const batches = new WeakMap<object, BlockSyncBatch>();

export function batchRendererBlockSync(renderer: object, sync: () => void): void {
  if (batches.has(renderer)) {
    sync();
    return;
  }

  const batch: BlockSyncBatch = {};
  batches.set(renderer, batch);
  try {
    sync();
  } finally {
    batches.delete(renderer);
  }
  // A frame already refreshes group context after applying page layout.
  (batch.renderFrame ?? batch.refreshGroupContext)?.();
}

export function refreshGroupContextAfterBlockSync(renderer: object, refresh: () => void): void {
  const batch = batches.get(renderer);
  if (batch) {
    batch.refreshGroupContext ??= refresh;
  } else {
    refresh();
  }
}

export function renderFrameAfterBlockSync(renderer: object, render: () => void): void {
  const batch = batches.get(renderer);
  if (batch) {
    batch.renderFrame ??= render;
  } else {
    render();
  }
}
