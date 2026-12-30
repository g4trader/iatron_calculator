// Next's "server-only" sentinel is resolved by the bundler in production.
// Route-handler unit tests execute directly in a Node server process (Node 24),
// outside Next's bundler. Resolve only this sentinel for that test process.
// The actual route, database guards, auth and rate-limit implementation are not mocked.
import { registerHooks } from 'node:module';

const sentinel = new URL('./server-only-stub.cjs', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') return { url: sentinel, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
