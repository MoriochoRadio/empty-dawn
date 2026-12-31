import { person } from "./people.js";

onmessage = ({ data }) => { for (const o of data) { const g = person(o), at = Object.entries(g.attributes).map(([n, a]) => [n, a.array, a.itemSize]), ix = new Uint32Array(g.index.array); postMessage({ key: `p${JSON.stringify(o)}`, at, ix }, [...at.map(a => a[1].buffer), ix.buffer]); } };
