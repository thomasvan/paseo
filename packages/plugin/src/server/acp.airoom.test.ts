// AIROOM-PATCH coverage (plugin-acp-startup-stderr)
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { runAcpProvider } from "./acp.js";
import { AcpRuntime } from "./acp-internal/connection.js";

const directories: string[] = [];
afterEach(async () => {
  for (const directory of directories.splice(0)) await rm(directory, { recursive: true });
});
async function registration(source: string, startupTimeoutMs = 2_000) {
  const directory = await mkdtemp(path.join(tmpdir(), "acp-stderr-"));
  directories.push(directory);
  const file = path.join(directory, "child.cjs");
  await writeFile(file, source);
  return runAcpProvider({
    id: "refusing",
    label: "Refusing",
    command: [process.execPath, file],
    acpOptions: { startupTimeoutMs },
  });
}
async function failure(source: string) {
  const provider = await registration(source);
  return provider.connect({ versions: [1], capabilities: [] }).then(
    () => {
      throw new Error("Expected refusal");
    },
    (error: Error) => error,
  );
}
it.each([false, true])("retains trailing stderr after stdout EOF (early EOF=%s)", async (early) => {
  const error = await failure(
    `${early ? "process.stdout.end();" : ""} setTimeout(() => { process.stderr.write('launcher refused\\nlast diagnostic', () => process.exit(23)); }, 20);`,
  );
  expect(error.message).toBe(
    "ACP provider refusing failed to initialize (23): ACP connection closed\nlauncher refused\nlast diagnostic",
  );
  expect(error.cause).toBeInstanceOf(Error);
});
it("reports an exit without stderr", async () => {
  expect((await failure("process.exit(7)")).message).toBe(
    "ACP provider refusing failed to initialize (7): ACP connection closed",
  );
});
// Windows has no POSIX signals: a child that kills itself there exits with code 1.
it.skipIf(process.platform === "win32")("reports the signal a POSIX child died of", async () => {
  expect((await failure("process.kill(process.pid, 'SIGTERM')")).message).toBe(
    "ACP provider refusing failed to initialize (SIGTERM): ACP connection closed",
  );
});
it.each([16_384, 16_385])("bounds stderr at the byte cap (%i)", async (bytes) => {
  const error = await failure(`process.stderr.write('x'.repeat(${bytes}), () => process.exit(9));`);
  expect(error.message).toBe(
    `ACP provider refusing failed to initialize (9): ACP connection closed\n${bytes > 16_384 ? "[stderr truncated]\n" : ""}${"x".repeat(16_384)}`,
  );
});
it("preserves ENOENT", async () => {
  const provider = runAcpProvider({
    id: "missing",
    label: "Missing",
    command: ["/nonexistent/airoom-acp"],
  });
  await expect(provider.connect({ versions: [1], capabilities: [] })).rejects.toMatchObject({
    code: "ENOENT",
  });
});
it("preserves the startup timeout", async () => {
  const provider = await registration(
    "process.stderr.write('timeout output'); setInterval(() => {}, 1000)",
    100,
  );
  await expect(provider.connect({ versions: [1], capabilities: [] })).rejects.toThrow(
    "ACP provider refusing did not initialize",
  );
});
it("reports a live child's initialize error promptly, with its message and stderr and no status", async () => {
  const provider = await registration(
    `process.stderr.write('live diagnostic');
    require('node:readline').createInterface({ input: process.stdin }).once('line', line => {
      const m = JSON.parse(line);
      process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m.id,error:{code:-32603,message:'refused by policy'}})+'\\n');
    });
    setInterval(() => {}, 1000);`,
    10_000,
  );
  const started = Date.now();
  const error = await provider.connect({ versions: [1], capabilities: [] }).then(
    () => {
      throw new Error("Expected refusal");
    },
    (caught: Error) => caught,
  );
  expect(Date.now() - started).toBeLessThan(5_000);
  // The child was still running, so the kill during cleanup is not reported as its status.
  expect(error.message).toBe(
    "ACP provider refusing failed to initialize: refused by policy\nlive diagnostic",
  );
});
it("drains heavy stderr before and after successful initialization", async () => {
  const provider = await registration(`
    const readline = require('node:readline');
    readline.createInterface({ input: process.stdin }).on('line', line => {
      const m = JSON.parse(line);
      process.stderr.write('x'.repeat(2 * 1024 * 1024), () => {
        process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m.id,result:{protocolVersion:1,agentCapabilities:{}}})+'\\n');
        process.stderr.write('y'.repeat(2 * 1024 * 1024));
      });
    });
  `);
  const connection = await provider.connect({ versions: [1], capabilities: [] });
  await connection.close();
});

it("caller cancellation wins over initialize transport close", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "acp-cancel-"));
  directories.push(directory);
  const marker = path.join(directory, "initializing");
  const child = path.join(directory, "child.cjs");
  await writeFile(
    child,
    `require('node:readline').createInterface({ input: process.stdin }).once('line', () => { require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'ready'); });`,
  );
  const controller = new AbortController();
  const reason = new Error("caller canceled initialization");
  const outcome = AcpRuntime.start({
    options: { id: "cancel", label: "Cancel", command: [process.execPath, child] },
    boundarySessionId: "cancel",
    env: {},
    emit: () => undefined,
    signal: controller.signal,
  }).then(
    async (runtime) => {
      await runtime.close();
      return null;
    },
    (error) => error,
  );
  try {
    await expect
      .poll(() => readFile(marker, "utf8").catch(() => ""), { timeout: 2_000 })
      .toBe("ready");
  } finally {
    controller.abort(reason);
  }
  expect(await outcome).toBe(reason);
});
