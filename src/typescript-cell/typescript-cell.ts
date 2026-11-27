import { basicSetup, EditorView } from "codemirror";
import { EditorState, Compartment } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { javascript } from "@codemirror/lang-javascript";
import { indentWithTab } from "@codemirror/commands";
import "../cell-type-selector/cell-type-selector.ts";
import "../cell-actions/cell-actions.ts";
import * as ts from "typescript"
import { Cell } from "../cell/cell.ts";
import { NotebookElement } from "../notebook/notebook/notebook.ts";

let language = new Compartment();
let tabSize = new Compartment();

export class TypescriptCellElement extends Cell {
  cellType: string = 'typescript';
  executionCount?: number = 0;
  #result: any[] = [];

  constructor(){
    super();
  }

  get result(): any[] {
    return this.#result;
  }

  set result(result: any){
    const output = this.qs('.cell-output.result')! as HTMLOutputElement;

    if(result instanceof HTMLElement){
      output.innerHTML = result.outerHTML;
    }else if(typeof result in ["string", "number", "boolean", "bigint"]){
      output.textContent = JSON.stringify(result);
    }else if(Array.isArray(result) || result instanceof Object){
      output.textContent = JSON.stringify(result);
    }else if(result === undefined){
      output.textContent = "undefined";
    }else if(result === null){
      output.textContent = "null";
    }else{
      output.textContent = JSON.stringify(result);
    }

    if(!Array.isArray(result)) result = [result];
    this.#result = Array.isArray(result) ? [...result] : result == null ? [] : [result];
  }

  log(...args: string[]): void {
    const messages = this.qs('.cell-output.messages')!;
    args.forEach((arg: string) => {
      const p = document.createElement('p');
      p.classList.add('log');
      p.innerText = arg;
      messages.appendChild(p);
    })
  }

  error(...args: string[]){
    const messages = this.qs('.cell-output.messages')!;
    args.forEach((arg: string) => {
      const p = document.createElement('p');
      p.classList.add('error');
      p.innerText = arg;
      messages.appendChild(p);
    })
  }

  async run(): Promise<any> {
    const context = this.createContext();
    const func = this.createFunction(context);
    const indicator = this.createIndicator(); 

    try{
      this.resetOutput();
      this.result = await func( ... Object.values( context ));
      this.executionCount!++;
    }catch(error){
      this.error(`Error ${error} ${(error as Error).stack}`);
    }finally{
      this.stopIndicator(indicator);
    }
  }

  private createContext(): any {
    const outputs = this.qs('.cell-outputs') as HTMLOutputElement;
    
    const indicator = this.qs('.cell-output.indicator') as HTMLOutputElement;
    const messages = this.qs('.cell-output.messages') as HTMLOutputElement;
    const result = this.qs('.cell-output.result') as HTMLOutputElement;

    // outputs.value = '';
    indicator.innerText = '';
    messages.value = '';
    result.value = '';

    /* remove this if the rest works
    outputs.appendChild(indicator);
    outputs.appendChild(messages);
    outputs.appendChild(result);
    */

    const notebook = (this.getRootNode() as any).host.closest('notebook-el') as NotebookElement;
    const context = {
      ...notebook.context,
      cell: this,
      output: outputs,
      console: {
        log: (...args: string[]) => {
          this.log(...args);
          console.log(...args);
        },
        error: (...args: string[]) => {
          this.error(...args);
          console.error(...args);
        },
        assert(...args: []){
          if(!args[0] as unknown as boolean){
            throw new Error(args[1] as unknown as string);
            console.assert(...args);
          }
        }
      }
    }

    return context;
  }

  resetOutput(): void {
    this.qs('.cell-outputs')!.innerHTML = `
      <output class="cell-output indicator"></output>
      <output class="cell-output messages"></output>
      <output class="cell-output result"></output>
      <output class="cell-output rendering"></output>
    `;
    this.result = undefined;
  }

  toJSON(): any {
    // todo: CodeCell?
    const outputs = [];

    this.qsa('.cell-output.messages>*')?.forEach((p) => {
      let output;
      if(p.classList.contains('log')){
        output = {
          "output_type": "stream",
          "name": "stdout",
          "text": p.innerText
        }
      }

      if(p.classList.contains('error')){
        output = { 
          "output_type": "stream",
          "name": "stderr",
          "text": p.innerText
        }
      }

      outputs.push(output);
    });
  
    // execute_result outputs
    if(this.result){
      outputs.push({
        "output_type": "execute_result",
        "execution_count": this.executionCount!,
        "data": {
          "text/plain": this.result
        }
      });
    }

    const obj = {
      "cell_type": "code",
      "execution_count": this.executionCount,
      "metadata": {
        "language": "typescript",
        "collapsed": false,
        "autoscroll": false
      },
      "source": this.source,
      "outputs": outputs
    };

    return obj;
  }

  static fromJSON(incoming: any): TypescriptCellElement {
    const cell = new TypescriptCellElement();
    cell.fromJSON(incoming);
    return cell;
  }

  fromJSON(incoming: any): void {
    this.ready.then(() => {
      this.executionCount = incoming.execution_count;
      
      if(typeof incoming.source === 'string'){
        this.source = incoming.source;
      }
      if(Array.isArray(incoming.source)){
        this.source = incoming.source.join('');
      }
      
      for(let output of incoming.outputs){
        if(output.name === 'stdout') this.log(output.text);
        if(output.name === 'stderr') this.error(output.text);
        if(output.output_type === 'execute_result') this.result = output.data["text/plain"];
      }
    });
  }

  toString(): string {
    return JSON.stringify(this.toJSON());
  }

  static fromString(str: string): TypescriptCellElement {
    const cell = JSON.parse(str);
    return TypescriptCellElement.fromJSON(cell);
  }

  fromString(str: string): void {
    const obj = JSON.parse(str);
    this.fromJSON(obj);
  }

  disconnectedCallback(){
    this.view.destroy();
  }

  setupCodeMirror(): void {
    const cell = this;

    function CtrlEnter(){
      return keymap.of([{
        key: "Ctrl-Enter",
        run(){
          cell.run();
          return true;
        }
      }])
    }

    this.view = new EditorView({
      state: EditorState.create({
        doc: '',
        extensions: [
          EditorView.contentAttributes.of({
            "aria-label": "Cell Editor"
          }),
          CtrlEnter(),
          basicSetup,
          keymap.of([ indentWithTab ]),
          language.of( javascript({ typescript: true })),
          tabSize.of( EditorState.tabSize.of( 2 )),
          EditorView.lineWrapping
        ]
      }),
      parent: this.qs('.cell-editor')!
    })
  }

  private createFunction(context: any) {
    const AsyncFunction = async function(){}.constructor;
    const source = ts.transpileModule(this.source, {
      module: ts.ModuleKind.ESNext,
      compact: false
    }).outputText;

    const func = new (AsyncFunction as any)( ...Object.keys( context ), `
      try{
        ${source}
      }catch(e){
        console.error(e.message);
        console.error(e.stack);
      }
    `)

    return func;
  }

  private createIndicator(): any {
    let indicator = this.qs('.cell-output.indicator');
    if(!indicator){
      const outputs = this.qs('.cell-outputs');
      indicator = document.createElement('output');
      indicator.classList.add('cell-output', 'indicator');
      outputs!.prepend(indicator);
    }
    
    let i = 0;
    const states = ['...', ':..', '.:.', '..:'];
    let indicating = setInterval(() => {
      indicator.innerText = states[i++ % states.length];
      if(i === states.length) i = 0;
    }, 250);

    return { indicator, indicating };
  }

  private stopIndicator(pkg: {indicator: HTMLElement, indicating: number}): void {
    clearInterval(pkg.indicating);
    (pkg.indicator as HTMLOutputElement).value = '';
  }
}

