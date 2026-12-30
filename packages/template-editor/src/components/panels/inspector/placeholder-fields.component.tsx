import type { EditxEngine, ImagePlaceholder } from "@editx/engine";
import { Button, Input, SwitchField } from "@editx/ui";
import type React from "react";
import { useEffect, useState } from "react";
import { en } from "../../../i18n/en";
import { InspectorRow } from "./inspector-row.component";

interface PlaceholderFieldsProps {
  engine: EditxEngine;
  placeholder: ImagePlaceholder;
  run: (action: () => void) => void;
}

export const PlaceholderFields: React.FC<PlaceholderFieldsProps> = (props) => {
  const { engine, placeholder, run } = props;
  const [mimeTypes, setMimeTypes] = useState(placeholder.acceptedMedia.mimeTypes.join(", "));
  const [width, setWidth] = useState(String(placeholder.acceptedMedia.minPixelWidth ?? ""));
  const [height, setHeight] = useState(String(placeholder.acceptedMedia.minPixelHeight ?? ""));

  useEffect(() => {
    setMimeTypes(placeholder.acceptedMedia.mimeTypes.join(", "));
    setWidth(String(placeholder.acceptedMedia.minPixelWidth ?? ""));
    setHeight(String(placeholder.acceptedMedia.minPixelHeight ?? ""));
  }, [placeholder]);

  const saveMedia = () =>
    run(() =>
      engine.template.updateImagePlaceholder(placeholder.id, {
        acceptedMedia: {
          mimeTypes: mimeTypes
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          ...(width ? { minPixelWidth: Number(width) } : {}),
          ...(height ? { minPixelHeight: Number(height) } : {}),
        },
      }),
    );
  const savePermissions = (update: Partial<ImagePlaceholder["permissions"]>) =>
    run(() =>
      engine.template.updateImagePlaceholder(placeholder.id, {
        permissions: { ...placeholder.permissions, ...update },
      }),
    );

  return (
    <div className="flex flex-col gap-2">
      <InspectorRow label={en.placeholderKey}>{placeholder.key}</InspectorRow>
      <InspectorRow label={en.allowedMediaTypes}>
        <Input
          aria-label={en.allowedMediaTypes}
          value={mimeTypes}
          onChange={(event) => setMimeTypes(event.currentTarget.value)}
          onBlur={saveMedia}
        />
      </InspectorRow>
      <InspectorRow label={en.minimumWidth}>
        <Input
          aria-label={en.minimumWidth}
          type="number"
          value={width}
          onChange={(event) => setWidth(event.currentTarget.value)}
          onBlur={saveMedia}
        />
      </InspectorRow>
      <InspectorRow label={en.minimumHeight}>
        <Input
          aria-label={en.minimumHeight}
          type="number"
          value={height}
          onChange={(event) => setHeight(event.currentTarget.value)}
          onBlur={saveMedia}
        />
      </InspectorRow>
      <SwitchField
        label={en.required}
        checked={placeholder.required}
        onChange={(required) =>
          run(() => engine.template.updateImagePlaceholder(placeholder.id, { required }))
        }
      />
      <SwitchField
        label={en.allowReplacement}
        checked={placeholder.permissions.replace}
        onChange={(replace) => savePermissions({ replace })}
      />
      <SwitchField
        label={en.allowCrop}
        checked={placeholder.permissions.crop}
        onChange={(crop) => savePermissions({ crop })}
      />
      <Button
        size="sm"
        variant="outline"
        onClick={() => run(() => engine.template.removeImagePlaceholder(placeholder.id))}
      >
        {en.removePlaceholder}
      </Button>
    </div>
  );
};
