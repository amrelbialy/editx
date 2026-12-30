# Embedded SDK user stories

This is a living planning document for teams embedding Editx in their products. Each story describes a complete host workflow. The capability map separates what Editx already offers, what needs polishing, and what may need to be added. A capability marked **Present** is not the same as a verified end-to-end result.

The image editor is the baseline. The template editor is noted where its work informs a possible solution, not counted as a capability of the image editor.

## EMBED-01: Profile photo cropper

**Story:** As a developer of a React SaaS app, I want users to crop their profile photo before upload so avatars look consistent.

**Flow:** Choose a local file → open a crop-only modal → crop to a square → save a 512 × 512 JPEG → host uploads it and closes the modal.

**Acceptance criteria**

- [ ] The host integrates the editor without installing Tailwind or changing its styling pipeline. The editor works in a narrow and a wide container without affecting host styles.
- [ ] Only Crop is visible, and users cannot change the 1:1 aspect ratio.
- [ ] The host receives a decodable JPEG exactly 512 × 512 pixels and uploads it. If upload fails, the modal stays open and the user can retry.
- [ ] Cancel leaves the original avatar unchanged. The modal can close and reopen without stale state.

## EMBED-02: CMS image annotation

**Story:** As a developer of a non-React CMS, I want editors to annotate private media and keep those edits editable so they can revise published images later.

**Flow:** Open a private library image → add text, shapes, and a logo from the host library → save the rendered image and editable project → reopen the project in a new editor instance.

**Acceptance criteria**

- [ ] A non-React host mounts and removes the editor without writing React code. Any runtime dependency is documented.
- [ ] The host opens an authorized image and inserts a logo from its own media picker without asking the user to download or re-upload assets.
- [ ] The host stores both the rendered image and the editable project. Reopening restores editable layers and their assets, even if the original signed URLs have expired.
- [ ] The host can warn about unsaved edits before leaving. Failed loads or exports can be surfaced to the user, and a failed upload is not presented as a successful save.

## EMBED-03: Tenant brand presets

**Story:** As a developer of a multi-tenant SaaS, I want to configure the editor for each customer's brand so their users create on-brand images without changing the host application.

**Flow:** Load a tenant's editor configuration → show their approved colors and fonts → create an image → switch to another tenant and open its editor.

**Acceptance criteria**

- [ ] Each editor instance uses its tenant's theme, colors, fonts, and enabled tools.
- [ ] Switching tenants does not leak colors, fonts, or editor state between instances.
- [ ] A configured font loads before the user commits text that uses it, or the host can identify the loading failure.
- [ ] The host can implement this with documented configuration, without maintaining a fork.

## EMBED-04: Marketplace product image

**Story:** As an online seller, I want to resize and adjust a product photo for a marketplace listing so it meets that marketplace's image requirements.

**Flow:** Open a product photo → choose the marketplace's configured dimensions → adjust brightness → export WebP → upload it to the listing.

**Acceptance criteria**

- [ ] The host can provide the marketplace's resize preset and allowed export formats.
- [ ] The saved file decodes, uses the requested format, and has the requested pixel dimensions.
- [ ] If the host upload fails, the seller can retry without losing the edit.
- [ ] The original product photo remains unchanged unless the host confirms the replacement.

## EMBED-05: Multi-size campaign assets

**Story:** As a marketing team member, I want to make a set of related social assets in one editor session so I can export the campaign together.

**Flow:** Open a campaign image → create square and landscape pages → add the campaign text to each → export the pages for delivery.

**Acceptance criteria**

- [ ] Pages can have distinct dimensions and editable content in the same project.
- [ ] The host can reopen the editable project with all campaign pages intact.
- [ ] The exported files correspond to the pages and dimensions shown in the editor.
- [ ] Export failure is visible to the host; it is not reported as a successful campaign save.

## EMBED-06: Localized editor

**Story:** As a developer of a localized SaaS product, I want the editor interface to follow the user's language so the editing experience feels part of my product.

**Flow:** User switches the host app to a supported language → the host opens the editor with that locale → user edits and saves an image.

**Acceptance criteria**

- [ ] The host can set or change the editor locale using the public API.
- [ ] Editor controls and messages use that locale, with a documented fallback for missing translations.
- [ ] Changing the editor locale does not unexpectedly change the host application's language.
- [ ] A developer can override specific labels without replacing the full translation catalog.

## EMBED-07: Host approval action

**Story:** As a product developer, I want to add my product's “Save as draft” action to the editor so users can follow our existing review workflow.

**Flow:** User edits an image → invokes the host-provided action in the editor → host stores a draft and shows its own confirmation or error.

**Acceptance criteria**

- [ ] The host can place a labeled action in a documented editor location.
- [ ] The action receives the current editable/exportable result through a public API, not private editor state.
- [ ] The host controls the pending, success, and failure states; failure does not close or discard the edit.
- [ ] The extension works with the documented integration framework.

## EMBED-08: Recoverable editing session

**Story:** As a user working on a long edit, I want my changes saved as a draft so I can recover them if I close the editor or lose the page.

**Flow:** Open a project → edit for several minutes → host saves a draft → reload the page → restore the last saved draft and continue.

**Acceptance criteria**

- [ ] The host can detect document changes before the user closes the editor.
- [ ] The host can persist a project snapshot and determine when it is safe to mark the draft saved.
- [ ] Reloading restores the last confirmed draft without overwriting a newer version.
- [ ] Save failures are surfaced and do not clear the unsaved indicator.

## EMBED-09: Next.js integration

**Story:** As a developer of a Next.js SaaS, I want to embed Editx on an editor page without breaking server rendering or the production build.

**Flow:** Add the editor to a route → build and render the app → open the route in the browser → load an image and save it.

**Acceptance criteria**

- [ ] The production build and server-rendered route succeed without browser-only globals being accessed during server rendering.
- [ ] The editor initializes only where the browser APIs it needs are available.
- [ ] Styles are included once and the editor renders correctly at the route's container size.
- [ ] The official setup guide covers the supported Next.js pattern and its limitations.

## EMBED-10: Coding-agent integration

**Story:** As a developer using an AI coding agent, I want it to integrate Editx into my existing app and verify the result so I don't have to translate documentation into code manually.

**Flow:** Ask the agent to add Editx to a fresh supported host → agent selects the matching version's integration recipe → agent builds and checks the working editor flow.

**Acceptance criteria**

- [ ] The agent can find concise, version-appropriate setup instructions and examples.
- [ ] Generated code uses only public APIs supported by the installed version.
- [ ] The agent runs a build or focused check and reports what it verified, not just what it generated.
- [ ] Missing prerequisites or unsupported host setups are reported with actionable next steps.

## Capability map

| Group | Stories | Present | Polish or verify | Add if needed |
| --- | --- | --- | --- | --- |
| Install and mount | EMBED-01, EMBED-02 | React, [vanilla mount and teardown](packages/image-editor/src/vanilla.ts), and a [Web Component](packages/image-editor/src/element.ts). | Remove the [host Tailwind setup](apps/demo/src/docs/image-editor/getting-started.mdx); test style isolation and repeated mount/unmount. Document React runtime requirements for non-React hosts. | Self-contained distribution if React dependency setup is still a barrier. |
| Fit the host product | EMBED-01, EMBED-02, EMBED-03, EMBED-04, EMBED-07 | [Tool selection, theming, and React slots/custom tools](packages/image-editor/src/config/config.types.ts). | Verify crop ratio locking, exact output sizing, instance-level tenant configuration, and a public way for a host action to obtain the current result. | Add a ratio lock, output sizing, or extension surface only if existing APIs cannot meet the story. |
| Connect customer assets | EMBED-02 | [Blob input](packages/image-editor/src/image-editor.types.ts) lets the host fetch authorized images itself. The [template editor's source APIs](packages/template-editor/src/template-editor.types.ts) are prior art. | Prove one private-asset flow with the host's existing media picker. | A public way to insert a host-selected asset if existing APIs cannot support it cleanly. Defer a shared source contract until both editors' needs are clear. |
| Brand and localization | EMBED-03, EMBED-06 | Theme, colors, font configuration, locale, translations, and translation override hooks in [editor configuration](packages/image-editor/src/config/config.types.ts). | Verify per-instance isolation, font readiness, changing locale, and missing-translation behavior. | Add only the configuration or events a real brand/localization flow cannot express today. |
| Resize and multi-page output | EMBED-04, EMBED-05 | Resize presets, export format configuration, and project persistence in [editor configuration](packages/image-editor/src/config/config.types.ts) and [EditorHandle](packages/image-editor/src/image-editor.types.ts). | Verify exact output dimensions/formats, page-specific output, project reopen, and failure reporting. | Add batch export or a stable public page-export API only if the workflow cannot be composed with existing APIs. |
| Save, reopen, and recover | EMBED-01, EMBED-02, EMBED-04, EMBED-05, EMBED-08 | [Image export, scene/project persistence, portable projects, and close-time dirty state](packages/image-editor/src/image-editor.types.ts). | Verify upload failure and retry, portable project reopening without live asset URLs, and the [CORS fallback](packages/engine/src/utils/image-loader.ts) that can defer a load problem until export. | Public change/dirty notifications before close and actionable errors where the host cannot observe failures today. |
| Framework compatibility | EMBED-02, EMBED-09 | React, vanilla, and Web Component entry points. | Prove install, SSR, hydration, and rendering in a supported Next.js app; document the exact tested versions and constraints. | Add a framework-specific adapter only if the supported public entry points are insufficient. |
| AI-assisted integration | EMBED-10 | Existing setup guides and API examples. | Make the working recipe version-aware and test whether a coding agent can integrate and verify it in a fresh host. | Read-only docs MCP if retrieval is the problem; scaffolding or diagnostics only if those are the repeated failures. |

## Verification results

| Story | Status | Evidence / next check |
| --- | --- | --- |
| EMBED-01 | Not run | Run the full crop-and-upload flow in a React host without Tailwind. Record setup time, output dimensions, and cancel/reopen behavior. |
| EMBED-02 | Not run | Run the full flow in a non-React host with private assets. Reopen the project after the signed URLs expire and test a load or upload failure. |
| EMBED-03 | Not run | Open two editor instances with different tenant themes and fonts; check for state or style leakage. |
| EMBED-04 | Not run | Export a marketplace-sized image in the requested format; inspect dimensions and test upload retry. |
| EMBED-05 | Not run | Create multiple differently sized pages, export them, and reopen the saved project. |
| EMBED-06 | Not run | Change host locale, open the editor, and check translated labels plus a deliberate missing-key fallback. |
| EMBED-07 | Not run | Add a host action, run it successfully and with a simulated host error, and verify edits remain available. |
| EMBED-08 | Not run | Persist a draft after edits, reload the host, restore it, and simulate a failed draft save. |
| EMBED-09 | Not run | Build and run the documented Next.js integration in production mode, including a direct route refresh. |
| EMBED-10 | Not run | Ask a coding agent to integrate a pinned Editx version in a fresh app; record code changes and checks it actually ran. |

For each run, record the Editx version, host stack, date, pass/fail result, and a link to the demo, test, or reproduction. For each new story, assign the next `EMBED-XX` ID, define the host flow and observable acceptance criteria, then update the capability map and results table. Acceptance criteria describe desired outcomes; they are not claims that the current product already passes them.
