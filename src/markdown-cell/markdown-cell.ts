import { marked } from 'marked';
import katex from 'katex';
import { Cell } from '../cell/cell.ts';
import type { CellActionsElement } from '../cell-actions/cell-actions.ts';

export class MarkdownCellElement extends Cell {
  isRendered: boolean = false;
  cellType: string = 'markdown';

  constructor(){
    super();
    this.ready.then(() => {
      this.setupEvents();
    })
  }

  get source(): string {
    return this.view ? this.view.state.doc.toString() : '';
  }

  set source(val: string) {
    if (this.view) {
      this.view.dispatch({
        changes: { 
          from: 0, 
          to: this.view.state.doc.length, 
          insert: val 
        }
      });
    }
  }

  private setupEvents(): void {
    // Toggle render when clicking the Render/Edit buttons at the top of the cell
    const cellActions = this.qs('cell-actions') as CellActionsElement;
    const runBtn = cellActions.qs('.run-cell') as HTMLButtonElement;
    runBtn?.addEventListener('click', () => this.toggleRender());

    // Double-click output container to go back to editor mode
    const output = this.qs('.cell-output.rendering');
    output?.addEventListener('dblclick', () => this.toggleRender(!this.isRendered));
  }

  async run(): Promise<void> {
    return Promise.resolve().then(() => {
      this.toggleRender();
    });
  }

  // Toggles between raw Markdown editor and rendered HTML/KaTeX output
  public toggleRender(forceState?: boolean): void {

    this.isRendered = forceState !== undefined ? forceState : !this.isRendered;

    const input = this.qs('.cell-editor')!;
    const output = this.qs('.cell-output.rendering')!;
    const runBtn = this.shadowRoot
        ?.querySelector('cell-actions')
        ?.shadowRoot
        ?.querySelector('.run-cell') as HTMLButtonElement;

    if (this.isRendered) {
      // 1. Convert Markdown to HTML
      const html = marked.parse(this.source) as string;
      output.innerHTML = html;

      // 2. Parse KaTeX Math ($$ block $$ and $ inline $)
      output.querySelectorAll("*").forEach(el => {
        if (el.children.length === 0 && el.textContent?.includes("$$")) {
          el.innerHTML = el.innerHTML.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
            try {
              return katex.renderToString(math.trim(), { displayMode: true });
            } catch (e) {
              return `<span class="katex-error">${math}</span>`;
            }
          });
        }

        if (el.children.length === 0 && el.textContent?.includes("$")) {
          el.innerHTML = el.innerHTML.replace(/\$([^\$\n]+?)\$/g, (_, math) => {
            try {
              return katex.renderToString(math.trim(), { displayMode: false });
            } catch (e) {
              return `<span class="katex-error">${math}</span>`;
            }
          });
        }
      });

      // 3. Swap UI visibility
      input.style.display = 'none';
      output.style.display = 'block';
      // this runBtn belongs to the cell-actions element
      if(runBtn) runBtn.innerText = 'Edit';
      this.isRendered = true;
    } else {
      // Return to Editor
      input.style.display = 'block';
      output.style.display = 'none';
      if(runBtn) runBtn.innerText = 'Render';
      this.isRendered = false;
      this.view.focus();
    }
  }

  toJSON(): Record<string, any> {
    return {
      "cell_type": "markdown",
      "metadata": {},
      "source": this.source
    };
  }

  fromJSON(obj: Record<string, any>): void {
    this.ready.then(() => {
      if(typeof obj.source === 'string'){
        this.source = obj.source;
      }
      if(Array.isArray(obj.source)){
        this.source = obj.source.join('');
      }

      this.toggleRender(true);
    });
  }

  static fromJSON(obj: any): MarkdownCellElement {
    const cell = new MarkdownCellElement();
    cell.fromJSON(obj);
    return cell;
  }

  static fromString(str: string): MarkdownCellElement {
    const value = JSON.parse(str);
    const cell = new MarkdownCellElement();
    cell.fromJSON(value);
    return cell;
  }
}
