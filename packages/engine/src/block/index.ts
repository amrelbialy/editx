export type {
  BlockData,
  BlockType,
  Color,
  DeepReadonly,
  EffectType,
  FillType,
  FontFaceReference,
  GradientFill,
  GradientStop,
  GradientType,
  ImageFill,
  ImageFillAlignment,
  ImageFillMode,
  ImageFillOptions,
  ImageFillUpdate,
  ImageSource,
  PageLayoutMode,
  PathViewBox,
  PropertyValue,
  ReadonlyBlockData,
  ResolvedImageFill,
  ResolvedTextBackground,
  ShapeGeometry,
  ShapeType,
  StrokeGradient,
  TextBackground,
  TextBackgroundGeometry,
  TextBackgroundOptions,
  TextBackgroundPadding,
  TextCurve,
  TextCurveDirection,
  TextGradient,
  TextRun,
  TextRunStyle,
  TextRunStyleUpdate,
  TextTransform,
} from "./block.types";
export type { AdjustmentConfig, AdjustmentParam } from "./block-api";
export { ADJUSTMENT_CONFIG, ADJUSTMENT_PARAMS, BlockAPI } from "./block-api";
export type {
  BlockCapabilities,
  BlockCapabilitiesUpdate,
  BlockCapability,
  BlockCapabilityErrorCode,
  ResolvedBlockCapabilities,
} from "./block-capabilities";
export { BlockCapabilityError } from "./block-capabilities";
export {
  getBlockDefaults,
  getEffectDefaults,
  getFillDefaults,
  getShapeDefaults,
} from "./block-defaults";
export {
  $restoreSelectionFromOffsets,
  cssStringToRunStyle,
  editorStateToRuns,
  getSelectionOffsets,
  runStyleToCssString,
  runsToEditorState,
  textRunStyleToCssPatch,
} from "./lexical-bridge";
export * from "./property-keys";
export type { TextEditorSessionOnChange } from "./text-editor-session";
export { TextEditorSession } from "./text-editor-session";
export { mergeAdjacentRuns } from "./text-run-utils";
