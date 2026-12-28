import type React from "react";
import { EditorShell } from "./components/shell/editor-shell.component";
import type { TemplateEditorProps } from "./template-editor.types";

export const TemplateEditor: React.FC<TemplateEditorProps> = (props) => <EditorShell {...props} />;
