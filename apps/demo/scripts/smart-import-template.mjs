import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const output = process.argv[2];
const replacement = process.argv[3];
if (!output) throw new Error("Pass the output directory of the Smart Import OCR or review script.");

const report = JSON.parse(await readFile(join(output, "ocr.json"), "utf8"));
const image = await readFile(join(output, "background.png"));
const server = await createServer({
	root: dirname(dirname(fileURLToPath(import.meta.url))),
	configFile: false,
	server: { middlewareMode: true, watch: null, ws: false },
	ssr: { noExternal: ["@editx/engine"] },
});

try {
	const { EDITX_TEMPLATE_KIND, EditxEngine } = await server.ssrLoadModule("@editx/engine");
	const engine = new EditxEngine();
	const reopened = new EditxEngine();
	try {
		await engine.scene.create({ width: report.width, height: report.height });
		engine.document.setProperties({
			kind: EDITX_TEMPLATE_KIND,
			metadata: { name: "Smart Import proof", description: "", tags: [], preview: null },
		});
		const page = engine.getActivePage();
		const { width, height, layout, text } = report;
		const artwork = engine.block.addImage(
			page,
			`data:image/png;base64,${image.toString("base64")}`,
			0,
			0,
			width,
			height,
			width,
			height,
		);
		engine.block.setName(artwork, "Flattened artwork");
		engine.block.setCapabilities(artwork, {
			selectable: false,
			movable: false,
			resizable: false,
			rotatable: false,
			deletable: false,
			styleEditable: false,
			contentReplaceable: false,
		});
		const headline = engine.block.addText(
			page,
			layout.x,
			layout.y,
			layout.width,
			layout.height,
			text,
			{
				style: {
					fontFamily: report.style?.fontFamily ?? "Arial",
					fontSize: layout.fontSize,
					fontWeight: report.style?.fontWeight ?? "bold",
					fill: report.style?.fill ?? "#19263b",
				},
			},
		);
		const variableId = engine.template.createVariable({
			type: "text",
			key: "headline",
			required: true,
			defaultValue: text,
		});
		engine.template.createBinding({ variableId, blockId: headline, property: "text" });

		const json = engine.document.saveToString();
		await reopened.document.loadFromString(json);
		assert.equal(reopened.block.getTextContent(headline), text);
		assert.equal(reopened.block.getCapabilities(artwork).selectable, false);
		assert.deepEqual(reopened.block.getImageSource(artwork), engine.block.getImageSource(artwork));
		await writeFile(join(output, "smart-import.editx.json"), json, { flag: "wx" });
		process.stdout.write(`Exported and reopened "${text}" as an editable headline.\n`);
		if (replacement !== undefined) {
			const result = await reopened.template.applyData(
				{ headline: replacement },
				{ mode: "complete" },
			);
			assert.equal(result.success, true, JSON.stringify(result.errors));
			assert.equal(reopened.block.getTextContent(headline), replacement);
			await writeFile(join(output, "personalized.editx.json"), reopened.document.saveToString(), {
				flag: "wx",
			});
			process.stdout.write(`Personalized it to "${replacement}".\n`);
		}
	} finally {
		engine.dispose();
		reopened.dispose();
	}
} finally {
	await server.close();
}
