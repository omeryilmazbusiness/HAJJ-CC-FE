/** Keeps programs from sending reports by the thousand, without any outside service: before each report the phone solves a small sum that the backend sets. People do not notice it. */

/** Long enough for the hardest sum on an old phone. */
const WAIT = 90_000;
/** The proof for a challenge of the backend. The worker loads while the challenge is still on its way. */
export function solve(asked: Promise<string>): Promise<string> {
  return new Promise((done, fail) => {
    const worker = new Worker(new URL('./proof.worker.ts', import.meta.url), { type: 'module' });
    let late = 0;
    const end = () => { worker.terminate(); window.clearTimeout(late); }, no = (why: unknown = new Error('no proof')) => { end(); fail(why); };
    worker.onerror = () => no();
    asked.then((challenge) => {
      late = window.setTimeout(no, WAIT);
      worker.onmessage = (e: MessageEvent<string>) => { end(); done(`${challenge}.${e.data}`); };
      worker.postMessage(challenge.split('.')[0]);
    }, no);
  });
}
