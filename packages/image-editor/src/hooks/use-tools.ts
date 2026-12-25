import type { EditxEngine, ShapeType } from "@editx/engine";
import { useCallback, useMemo } from "react";
import type { EditorEventCallbacks, ImageEditorConfig } from "../config/config.types";
import { useImageEditorStore } from "../store/image-editor-store";
import { useAdjustmentsTool } from "./use-adjustments-tool";
import { type UseBlockActionsReturn, useBlockActions } from "./use-block-actions";
import { useBlockEffects } from "./use-block-effects";
import { useCropTool } from "./use-crop-tool";
import { useFilterTool } from "./use-filter-tool";
import { useImageFillCrop } from "./use-image-fill-crop";
import { useImageTool } from "./use-image-tool";
import { useNotifications } from "./use-notifications";
import { useRotateFlipTool } from "./use-rotate-flip-tool";
import { useShapesTool } from "./use-shapes-tool";
import { type TextPreset, useTextTool } from "./use-text-tool";
import { useToolManager } from "./use-tool-manager";

const SHAPE_NAMES: Record<string, string> = {
  rect: "Rectangle",
  ellipse: "Ellipse",
  polygon: "Polygon",
  star: "Star",
  line: "Arrow",
};

export interface UseToolsOptions {
  engineRef: React.RefObject<EditxEngine | null>;
  engine: EditxEngine | null;
  selectedShapeId: number | null;
  setSelectedShapeId: (id: number | null) => void;
  events?: EditorEventCallbacks;
  /** Fully merged config (defaults + user). Passed explicitly because tool
   *  hooks run outside the config provider. */
  config: ImageEditorConfig;
}

export function useTools({
  engineRef,
  engine,
  selectedShapeId,
  setSelectedShapeId,
  events,
  config,
}: UseToolsOptions) {
  const notify = useNotifications();

  const selectedBlockType =
    engine && selectedShapeId !== null ? (engine.block.getType(selectedShapeId) ?? null) : null;
  const hasSelectedBlock =
    selectedBlockType === "text" ||
    selectedBlockType === "graphic" ||
    selectedBlockType === "image" ||
    selectedBlockType === "group";

  // --- Individual tool hooks ---
  const crop = useCropTool({ engineRef, config });
  const rotateFlip = useRotateFlipTool({ engineRef });
  const adjustments = useAdjustmentsTool({ engineRef });
  const filter = useFilterTool({ engineRef });
  const shapes = useShapesTool({ engineRef, config });
  const textTool = useTextTool({ engineRef, config });
  const imageTool = useImageTool({ engineRef, imageConfig: config.image });
  const imageFillCrop = useImageFillCrop({ engineRef, engine, enterCropMode: crop.enterCropMode });
  const blockActions = useBlockActions({
    engineRef,
    engine,
    selectedBlockId: hasSelectedBlock ? selectedShapeId : null,
    onDeselect: () => setSelectedShapeId(null),
  });

  // --- Notification-wrapped callbacks ---
  const cropApply = useCallback(() => {
    if (imageFillCrop.isActive) imageFillCrop.apply();
    else crop.handleCropApply();
    notify.success("Image cropped");
  }, [crop.handleCropApply, imageFillCrop.apply, imageFillCrop.isActive, notify]);

  const cropCancel = useCallback(() => {
    if (imageFillCrop.isActive) imageFillCrop.cancel();
    else crop.handleCropCancel();
  }, [crop.handleCropCancel, imageFillCrop.cancel, imageFillCrop.isActive]);

  const cropReset = useCallback(() => {
    if (imageFillCrop.isActive) imageFillCrop.reset();
    else crop.handleCropCancel();
  }, [crop.handleCropCancel, imageFillCrop.isActive, imageFillCrop.reset]);

  const addShape = useCallback(
    (shapeType: ShapeType, sides?: number) => {
      shapes.handleAddShape(shapeType, sides);
      notify.success(`${SHAPE_NAMES[shapeType] ?? "Shape"} added`);
    },
    [shapes, notify],
  );

  const addText = useCallback(
    (preset?: TextPreset) => {
      textTool.handleAddText(preset);
      notify.success("Text added");
    },
    [textTool, notify],
  );

  const addTextPreset = useCallback(
    (id: string) => {
      textTool.handleAddTextPreset(id);
      notify.success("Text added");
    },
    [textTool, notify],
  );

  const addShapePreset = useCallback(
    (id: string) => {
      shapes.handleAddShapePreset(id);
      notify.success("Shape added");
    },
    [shapes, notify],
  );

  const addImage = useCallback(
    async (file: File) => {
      await imageTool.handleAddImage(file);
      notify.success("Image added");
    },
    [imageTool, notify],
  );

  const replaceImage = useCallback(
    async (file: File, blockId: number) => {
      await imageTool.handleReplaceImage(file, blockId);
      notify.success("Image replaced");
    },
    [imageTool, notify],
  );

  const duplicate = useCallback(() => {
    if (!hasSelectedBlock) return false;
    const duplicated = blockActions.duplicate();
    if (duplicated) notify.success("Duplicated");
    return duplicated;
  }, [blockActions, hasSelectedBlock, notify]);

  const deleteBlock = useCallback(() => {
    if (!hasSelectedBlock) return false;
    const deleted = blockActions.deleteBlock();
    if (deleted) notify.success("Deleted");
    return deleted;
  }, [blockActions, hasSelectedBlock, notify]);

  const notifyingBlockActions: UseBlockActionsReturn = useMemo(
    () => ({ ...blockActions, duplicate, deleteBlock }),
    [blockActions, duplicate, deleteBlock],
  );

  // --- Block type & effects ---
  const blockEffects = useBlockEffects({
    engineRef,
    blockId:
      selectedBlockType === "image" || selectedBlockType === "graphic" ? selectedShapeId : null,
  });

  // --- Tool manager (with notification-wrapped cropApply) ---
  const cropForManager = useMemo(
    () => ({
      enterCropMode: crop.enterCropMode,
      handleCropApply: cropApply,
      handleCropCancel: cropCancel,
      handleCropReset: cropReset,
    }),
    [crop.enterCropMode, cropApply, cropCancel, cropReset],
  );

  const { activeTool, activeToolId, handleSidebarToolSelect, handleDone, handleContextualReset } =
    useToolManager({ engineRef, crop: cropForManager, rotateFlip, adjustments, filter, events });

  // --- Active tool state for store reads ---
  const setActiveTool = useImageEditorStore((s) => s.setActiveTool);

  return {
    // Raw tool hooks (for SidePanel / CanvasPane to read specific methods)
    crop: { ...crop, handleCropApply: cropApply, handleCropCancel: cropCancel },
    imageFillCrop,
    rotateFlip,
    adjustments,
    filter,
    blockActions: notifyingBlockActions,
    blockEffects,
    selectedBlockType,
    hasSelectedBlock,
    notify,

    // Notification-wrapped callbacks
    addShape,
    addText,
    addTextPreset,
    addShapePreset,
    addImage,
    replaceImage,
    duplicate,
    deleteBlock,

    // Tool manager
    activeTool,
    activeToolId,
    handleSidebarToolSelect,
    handleDone,
    handleContextualReset,
    setActiveTool,
  };
}
