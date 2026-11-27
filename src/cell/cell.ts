import { basicSetup } from "codemirror";
import { EditorState, Compartment } from "@codemirror/state";
import { keymap, EditorView } from "@codemirror/view";
import { markdown } from "@codemirror/lang-markdown";
import { marked } from "marked";
import katex from "katex";
import { javascript } from "@codemirror/lang-javascript";
import { indentWithTab } from "@codemirror/commands";
import type { MarkdownCell } from "../markdown-cell/markdown-cell.ts";


import "../cell-type-selector/cell-type-selector.ts";
import "../cell-actions/cell-actions.ts";
import { Cell } from "../cell/cell.ts";

let language = new Compartment();
let tabSize = new Compartment();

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
      await this.fetchStyle();
      await this.fetchTemplate();
      await this.setupCodeMirror();
      resolve(true);
    });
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
    this.qs('cell-type')?.setAttribute('data-selected', this.cellType);
  }

  async setupCodeMirror(): Promise<void> {
    const cell = this;
    const run = () => cell.cellType === 'markdown' ? cell.toggleRender() : cell.run();

    const CtrlEnter = keymap.of([{
      key: "Ctrl-Enter",
      run
    }]);

    const languages = {
      "markdown": markdown(),
      "typescript": language.of( javascript({ typescript: true })),
      "javascript": language.of( javascript({ typescript: false }))
    }

    const extensions = [
      EditorView.contentAttributes.of({
        'aria-label': "Cell editor"
      }),
      CtrlEnter,
      basicSetup,
      keymap.of([indentWithTab]),
      language.of(languages[this.cellType]),
      tabSize.of(EditorState.tabSize.of(2)),
      EditorView.lineWrapping
    ];
    
    this.view = new EditorView({
      state: EditorState.create({ extensions }), 
      parent: this.qs('.cell-editor')
    });
  }

  get source(): string {
    return this.view.state.doc.toString();
  }

  set source(val: string){
    this.view.dispatch({
      changes: { from: 0, to: this.view.state.doc.length, insert: val }
    });
  }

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

  fromString(str: string): void {
    const value = JSON.parse(str);
    this.fromJSON(value);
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