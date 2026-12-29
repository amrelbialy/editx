import type { EditxEngine, ImageFillCrop, ImageFillCropUpdate } from "@editx/engine";
import React, { useCallback, useEffect } from "react";
import type { EditorSlots } from "../../config/config.types";
import { useConfig } from "../../config/config-context";
import type { UseBlockActionsReturn } from "../../hooks/use-block-actions";
import { useBlockImageFill } from "../../hooks/use-block-image-fill";
import { useBlockScreenRect } from "../../hooks/use-block-screen-rect";
import { useImageEditorStore } from "../../store/image-editor-store";
import { PageNavigation } from "../page-navigation/page-navigation";
import { TextEditorOverlay } from "../text-editor-overlay";
import { BlockPropertiesBar } from "./block-properties-bar";
import { canEditTextBlock } from "./can-edit-text-block";
import { CanvasArea } from "./canvas-area";
import { CanvasBlockOverlay } from "./canvas-block-overlay";
import { ImageFillCropToolbar } from "./image-fill-crop-toolbar";
import { ToolPropertiesBar } from "./tool-properties-bar";
import { useBoundTextEditingGuard } from "./use-bound-text-editing-guard";

interface CanvasPaneProps {
  canvasRef: React.RefObject<HTMLDivElement | null>;
  engine: EditxEngine | null;
  activeTool: string;
  selectedShapeId: number | null;
  selectedBlockType: string | null;
  hasSelectedBlock: boolean;
  blockActions: UseBlockActionsReturn;
  rotateFlip: {
    handleRotateClockwise: () => void;
    handleRotateCounterClockwise: () => void;
    handleFlipHorizontal: () => void;
    handleFlipVertical: () => void;
  };
  replaceImage: (file: File, blockId: number) => Promise<void>;
  activeCustomToolBar?: React.ComponentType;
  slots?: EditorSlots;
  onContextualReset: () => void;
  onDone: () => void;
  onCropImageFill?: (blockId: number) => void;
  onCropCancel?: () => void;
  imageFillCrop?: {
    isActive: boolean;
    crop: ImageFillCrop | null;
    update: (change: ImageFillCropUpdate) => void;
    rotateLeft: () => void;
    rotateRight: () => void;
    flipHorizontal: () => void;
    flipVertical: () => void;
  };
}

export const CanvasPane: React.FC<CanvasPaneProps> = (props) => {
  const {
    canvasRef,
    engine,
    activeTool,
    selectedShapeId,
    selectedBlockType,
    hasSelectedBlock,
    blockActions,
    rotateFlip,
    replaceImage,
    activeCustomToolBar,
    slots,
    onContextualReset,
    onDone,
    onCropImageFill,
    onCropCancel,
    imageFillCrop,
  } = props;

  const blockScreenRect = useBlockScreenRect(engine ?? null, selectedShapeId);
  const hasImageFill = useBlockImageFill(engine, selectedShapeId, selectedBlockType);
  const config = useConfig();

  const editingTextBlockId = useImageEditorStore((s) => s.editingTextBlockId);
  const editingTextClickPos = useImageEditorStore((s) => s.editingTextClickPos);
  const setEditingTextBlockId = useImageEditorStore((s) => s.setEditingTextBlockId);
  const setTextSelectionRange = useImageEditorStore((s) => s.setTextSelectionRange);

  const handleCloseTextEditor = useCallback(() => {
    setEditingTextBlockId(null);
    setTextSelectionRange(null);
  }, [setEditingTextBlockId, setTextSelectionRange]);

  useBoundTextEditingGuard(engine, handleCloseTextEditor);

  // Subscribe to dblclick on text blocks to enter inline editing.
  // Gate on group context: only open the editor when the resolved text block is
  // a DIRECT CHILD of the active group context. An ungrouped text block (top
  // level, no group parent) still opens on the FIRST dblclick.
  useEffect(() => {
    if (!engine) return;
    return engine.block.onBlockDoubleClick((blockId: number, screenPos) => {
      if (engine.block.getType(blockId) !== "text") return;
      if (blockActions.isLocked && selectedShapeId === blockId) return;
      if (!canEditTextBlock(engine, blockId)) return;

      const stack = engine.block.getGroupContext();
      const parent = engine.block.getParent(blockId);

      if (stack.length === 0) {
        // Top level: open only when the block is not nested in a group.
        if (parent == null || engine.block.getType(parent) !== "group") {
          setEditingTextBlockId(blockId, screenPos);
        }
        return;
      }

      // Inside a group: open only for direct children of the active context.
      if (parent === stack[stack.length - 1]) {
        setEditingTextBlockId(blockId, screenPos);
      }
    });
  }, [engine, blockActions.isLocked, selectedShapeId, setEditingTextBlockId]);

  useEffect(() => {
    if (blockActions.isLocked && editingTextBlockId === selectedShapeId) {
      handleCloseTextEditor();
    }
  }, [blockActions.isLocked, editingTextBlockId, selectedShapeId, handleCloseTextEditor]);

  useEffect(() => {
    if (!engine) return;
    const handler = () => {
      const blockId = useImageEditorStore.getState().editingTextBlockId;
      if (blockId !== null) {
        engine.block.select(blockId);
        setEditingTextBlockId(null);
        setTextSelectionRange(null);
      }
    };
    engine.on("stage:click", handler);
    return () => engine.off("stage:click", handler);
  }, [engine, setEditingTextBlockId, setTextSelectionRange]);

  const isImageFillCropping = imageFillCrop?.isActive === true;
  const header =
    !isImageFillCropping &&
    !blockActions.isLocked &&
    engine &&
    selectedShapeId !== null &&
    hasSelectedBlock ? (
      <BlockPropertiesBar
        engine={engine}
        blockId={selectedShapeId}
        blockType={selectedBlockType as "text" | "graphic" | "image" | "group"}
        onCropImageFill={onCropImageFill}
      />
    ) : activeTool !== "select" &&
      (selectedBlockType !== "page" || !config.ui?.pageNavigation || activeTool === "crop") ? (
      <ToolPropertiesBar
        activeTool={activeTool}
        onReset={onContextualReset}
        onDone={onDone}
        onCancel={imageFillCrop?.isActive ? onCropCancel : undefined}
        onRotateClockwise={
          imageFillCrop?.isActive ? imageFillCrop.rotateRight : rotateFlip.handleRotateClockwise
        }
        onRotateCounterClockwise={
          imageFillCrop?.isActive
            ? imageFillCrop.rotateLeft
            : rotateFlip.handleRotateCounterClockwise
        }
        onFlipHorizontal={
          imageFillCrop?.isActive ? imageFillCrop.flipHorizontal : rotateFlip.handleFlipHorizontal
        }
        onFlipVertical={
          imageFillCrop?.isActive ? imageFillCrop.flipVertical : rotateFlip.handleFlipVertical
        }
        showRotateFlip={
          activeTool === "crop"
            ? imageFillCrop?.isActive || config.crop?.showRotateFlip !== false
            : true
        }
        customContent={
          <>
            {imageFillCrop?.isActive && imageFillCrop.crop && (
              <ImageFillCropToolbar crop={imageFillCrop.crop} onChange={imageFillCrop.update} />
            )}
            {activeCustomToolBar
              ? React.createElement(activeCustomToolBar)
              : slots?.contextualBarExtra}
          </>
        }
      />
    ) : undefined;

  const supportsOverlay =
    selectedBlockType === "text" ||
    selectedBlockType === "graphic" ||
    selectedBlockType === "image" ||
    selectedBlockType === "group";
  const overlay =
    !isImageFillCropping &&
    engine &&
    selectedShapeId !== null &&
    hasSelectedBlock &&
    supportsOverlay &&
    blockScreenRect ? (
      <CanvasBlockOverlay
        blockType={selectedBlockType!}
        screenRect={blockScreenRect}
        isEditingText={editingTextBlockId !== null}
        onEditText={
          blockActions.isLocked ||
          selectedBlockType !== "text" ||
          !canEditTextBlock(engine, selectedShapeId)
            ? undefined
            : () => setEditingTextBlockId(selectedShapeId)
        }
        onReplaceImage={
          !blockActions.isLocked && (selectedBlockType === "image" || hasImageFill)
            ? (file: File) => replaceImage(file, selectedShapeId)
            : undefined
        }
        blockActions={blockActions}
      />
    ) : undefined;

  return (
    <CanvasArea
      canvasRef={canvasRef}
      header={header}
      overlay={overlay}
      reservePageControlsSpace={!!config.ui?.pageNavigation}
    >
      {config.ui?.pageNavigation && engine && (
        <PageNavigation engine={engine} layout={config.ui.pageLayout} />
      )}
      {engine && editingTextBlockId !== null && canEditTextBlock(engine, editingTextBlockId) && (
        <TextEditorOverlay
          key={editingTextBlockId}
          engine={engine}
          blockId={editingTextBlockId}
          clickScreenPos={editingTextClickPos}
          onClose={handleCloseTextEditor}
        />
      )}
    </CanvasArea>
  );
};
