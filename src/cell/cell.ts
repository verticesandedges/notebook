import { EditorView } from "codemirror";
import { CellTypeSelector } from "../notebook/cell-type-selector/cell-type-selector.ts";

export abstract class Cell extends HTMLElement {
  view!: EditorView;
  qs!: (query: string) => HTMLElement | null | undefined;
  qsa!: (query: string) => NodeListOf<Element> | undefined;
  ready: Promise<boolean>;

  executionCount?: number = 0;
  #result: any[] = [];
  
  abstract cellType: string;

  constructor(){
    super();
    this.attachShadow({ mode: "open" });
    this.qs = (query: string) => this.shadowRoot?.querySelector(query);
    this.qsa = (query: string) => this.shadowRoot!.querySelectorAll(query);

    this.ready = new Promise(async (resolve, _) => {
      await this.setupCellTypeSelector();
      await this.fetchStyle();
      await this.fetchTemplate();
      this.setupCodeMirror();

      resolve(true);
    });

    this.view.focus();
  }

  async setupCellTypeSelector(): Promise<void> {
    const cts = this.qs('.cell-type-selector') as CellTypeSelector;
    cts.selected = this.cellType;
    return Promise.resolve();
  }

  async fetchStyle(): Promise<void> {
    const css = await (await fetch(new URL('./cell.css', import.meta.url))).text();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    this.shadowRoot!.adoptedStyleSheets = [sheet];
  }

  async fetchTemplate(): Promise<void> {
    const html = await (await fetch(new URL('./cell.html', import.meta.url))).text();
    this.shadowRoot!.innerHTML = html;
  }

  get source(): string {
    return this.view.state.doc.toString();
  }

  set source(val: string){
    this.view.dispatch({
      changes: { from: 0, to: this.view.state.doc.length, insert: val }
    });
  }

  abstract setupCodeMirror(): void;

  abstract run(): Promise<void>;

  resetOutput(): void {
    this.qs('.cell-outputs')!.innerHTML = `
      <output class="cell-output indicator"></output>
      <output class="cell-output messages"></output>
      <output class="cell-output error"></output>
      <output class="cell-output result"></output>
    `;

    this.#result = [];
  }

  abstract toJSON(): Record<string, any>;

  abstract fromJSON(value: Record<string, any>): void;

  static fromJSON<C extends Cell>(this: new () => C, value: Record<string, any>): C {
    const cell = new this();
    cell.fromJSON(value);
    return cell;
  }

  static fromString<C extends Cell>(this: new () => C, str: string): C {
    const value = JSON.parse(str);
    return this.fromJSON(value);
  }

  toString(): string {
    return JSON.stringify(this.toJSON());
  }

  disconnectedCallback(){
    this.view.destroy();
  }
  
  focus(){
    this.qs('.cell-editor')!.focus();
  }
}