// tsx watch arranca desde TypeScript. La imagen de la demo usa el JS compilado.
import { register } from "tsx/esm/api";
register();
await import("./simulation-worker.ts");
