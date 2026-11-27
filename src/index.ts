import { CellTypeSelector } from "./cell-type-selector/cell-type-selector.ts";
import { MarkdownCellElement } from "./markdown-cell/markdown-cell.ts";
import { NotebookElement } from "./notebook/notebook.ts";
import { CellActionsElement } from "./cell-actions/cell-actions.ts";
import { JavascriptCellElement } from "./javascript-cell/javascript-cell.ts";
import { TypescriptCellElement } from "./typescript-cell/typescript-cell.ts";
import { NotebookActionsElement } from "./notebook-actions/notebook-actions.ts";
import { NotebookAppElement } from "./notebook-app/notebook-app.ts";

window.customElements.define("markdown-cell", MarkdownCellElement);
window.customElements.define("notebook-el", NotebookElement);
window.customElements.define("cell-type", CellTypeSelector)
window.customElements.define("cell-actions", CellActionsElement);
window.customElements.define("javascript-cell", JavascriptCellElement);
window.customElements.define('typescript-cell', TypescriptCellElement);
window.customElements.define('notebook-actions', NotebookActionsElement);
window.customElements.define('notebook-app', NotebookAppElement);

if('serviceWorker' in navigator){
  navigator.serviceWorker
  .register(new URL('./sw.ts', import.meta.url), {type: "module", scope: "/notebook/"})
  .then(reg => console.log("Service worker registered", reg.scope))
  .catch(err => console.error("Service worker registration failed", err));
}