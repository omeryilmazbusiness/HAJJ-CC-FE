/**
 * Minimal state container used by the design engines. `setState` merges and notifies the single
 * subscriber (the React view); React batches the resulting renders.
 */
export class DCLogic {
  props: any;
  state: any = {};
  _l: (() => void) | null = null;
  constructor(props?: any) { this.props = props; }
  start() {}
  stop() {}
  componentWillUnmount() {}
  setState(p: any) {
    this.state = Object.assign({}, this.state, typeof p === 'function' ? p(this.state) : p);
    if (this._l) this._l();
  }
}
