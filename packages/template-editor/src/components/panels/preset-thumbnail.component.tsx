import type { ShapeGeometry } from "@editx/engine";
import { type CSSProperties, useId } from "react";
import type { ShapePreset } from "../../config/shape-preset-catalog";
import type { TextPreset } from "../../config/text-preset-catalog";

type Preset = ShapePreset | TextPreset;

export function PresetThumbnail({ preset }: { preset: Preset }) {
  if ("geometry" in preset) return <ShapeThumbnail preset={preset} />;
  if (preset.curve) return <CurvedTextThumbnail preset={preset} />;
  const samples = preset.blocks ?? [
    {
      text: preset.text ?? preset.label,
      fontSize: preset.fontSize ?? 36,
      style: preset.style ?? {},
    },
  ];

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden px-2">
      {samples.map((sample) => (
        <span
          key={`${sample.text}-${sample.fontSize}`}
          className="max-w-full truncate text-center leading-tight"
          style={textStyle(sample.style, sample.fontSize)}
        >
          {sample.text}
        </span>
      ))}
    </div>
  );
}

function CurvedTextThumbnail({ preset }: { preset: TextPreset }) {
  const pathId = useId();
  const path = preset.curve?.direction === "up" ? "M 8 54 Q 80 -8 152 54" : "M 8 8 Q 80 70 152 8";
  const style = textStyle(preset.style, preset.fontSize ?? 36);
  return (
    <svg aria-hidden="true" viewBox="0 0 160 64" className="h-full w-full">
      <path id={pathId} d={path} fill="none" />
      <text
        fill={typeof style.color === "string" ? style.color : "#111827"}
        fontFamily={style.fontFamily}
        fontSize={style.fontSize}
        fontWeight={style.fontWeight}
        fontStyle={style.fontStyle}
        stroke={preset.style?.textStrokeColor}
        strokeWidth={preset.style?.textStrokeWidth}
      >
        <textPath href={`#${pathId}`} startOffset="50%" textAnchor="middle">
          {preset.text}
        </textPath>
      </text>
    </svg>
  );
}

function textStyle(style: TextPreset["style"], fontSize: number): CSSProperties {
  const css: CSSProperties = {
    fontSize: Math.min(fontSize / 3, 26),
    fontFamily: style?.fontFamily,
    fontWeight: style?.fontWeight,
    fontStyle: style?.fontStyle,
    color: style?.fill ?? "#111827",
    letterSpacing: style?.letterSpacing,
    textTransform: style?.textTransform,
    textDecoration: style?.textDecoration,
    textShadow: style?.textShadowColor
      ? `${style.textShadowOffsetX ?? 0}px ${style.textShadowOffsetY ?? 0}px ${style.textShadowBlur ?? 0}px ${style.textShadowColor}`
      : undefined,
    WebkitTextStroke: style?.textStrokeColor
      ? `${style.textStrokeWidth ?? 1}px ${style.textStrokeColor}`
      : undefined,
    backgroundColor: style?.backgroundColor,
    borderRadius: style?.backgroundCornerRadius,
    padding: style?.backgroundPadding
      ? `${style.backgroundPadding.top ?? 0}px ${style.backgroundPadding.right ?? 0}px`
      : undefined,
  };
  if (style?.fillGradient) {
    css.backgroundImage = `linear-gradient(${style.fillGradient.angle ?? 0}deg, ${style.fillGradient.stops.map((stop) => `${stop.color} ${stop.offset * 100}%`).join(", ")})`;
    css.backgroundClip = "text";
    css.color = "transparent";
    css.WebkitBackgroundClip = "text";
  }
  return css;
}

function ShapeThumbnail({ preset }: { preset: ShapePreset }) {
  const gradientId = useId();
  const fill =
    preset.fill.kind === "gradient" || preset.fill.kind === "image"
      ? `url(#${gradientId})`
      : preset.fill.color;
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className="h-full w-full p-3">
      {preset.fill.kind === "gradient" && (
        <defs>
          <linearGradient id={gradientId} gradientTransform={`rotate(${preset.fill.angle} .5 .5)`}>
            {preset.fill.stops.map((stop) => (
              <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
            ))}
          </linearGradient>
        </defs>
      )}
      {preset.fill.kind === "image" && (
        <defs>
          <pattern id={gradientId} width="1" height="1" patternUnits="objectBoundingBox">
            {preset.fill.src ? (
              <image
                href={preset.fill.src}
                width="1"
                height="1"
                preserveAspectRatio="xMidYMid slice"
              />
            ) : (
              <rect width="1" height="1" fill="#d1d5db" />
            )}
          </pattern>
        </defs>
      )}
      <ShapeGeometryPreview
        geometry={preset.geometry}
        fill={fill}
        stroke={preset.stroke?.color}
        strokeWidth={preset.stroke?.width ? Math.min(preset.stroke.width, 8) : undefined}
      />
    </svg>
  );
}

function ShapeGeometryPreview({
  geometry,
  fill,
  stroke,
  strokeWidth,
}: {
  geometry: ShapeGeometry;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
}) {
  const common = { fill, stroke, strokeWidth, strokeLinejoin: "round" as const };
  if (geometry.type === "ellipse") return <ellipse {...common} cx="50" cy="50" rx="43" ry="38" />;
  if (geometry.type === "polygon") {
    const points = polygonPoints(geometry.sides ?? 5);
    return <polygon {...common} points={points} />;
  }
  if (geometry.type === "star") {
    return <polygon {...common} points={starPoints(geometry.points ?? 5)} />;
  }
  if (geometry.type === "path") return <path {...common} d={geometry.pathData} />;
  if (geometry.type === "line") {
    return <line {...common} x1="10" y1="50" x2="90" y2="50" stroke={stroke ?? fill} />;
  }
  return (
    <rect
      {...common}
      x="8"
      y="15"
      width="84"
      height="70"
      rx={geometry.cornerRadius ? Math.min(geometry.cornerRadius, 24) : 5}
    />
  );
}

function polygonPoints(sides: number): string {
  return Array.from({ length: sides }, (_, index) => {
    const angle = (index / sides) * Math.PI * 2 - Math.PI / 2;
    return `${50 + Math.cos(angle) * 42},${50 + Math.sin(angle) * 42}`;
  }).join(" ");
}

function starPoints(points: number): string {
  return Array.from({ length: points * 2 }, (_, index) => {
    const angle = (index / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const radius = index % 2 === 0 ? 44 : 20;
    return `${50 + Math.cos(angle) * radius},${50 + Math.sin(angle) * radius}`;
  }).join(" ");
}
