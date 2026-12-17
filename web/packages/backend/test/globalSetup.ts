import dynamoDbLocal from 'dynamo-db-local';
import type { ChildProcess } from 'node:child_process';

const PORT = 18321;
let proc: ChildProcess | undefined;

export async function setup() {
  proc = dynamoDbLocal.spawn({ port: PORT, stdio: 'ignore' });
  process.env.DDB_ENDPOINT = `http://localhost:${PORT}`;
  process.env.AWS_ACCESS_KEY_ID ||= 'local';
  process.env.AWS_SECRET_ACCESS_KEY ||= 'local';
  process.env.AWS_REGION ||= 'us-east-1';

  // Give the JVM a moment to bind its port before any test tries to connect.
  await waitForPort(PORT, 15000);
}

export async function teardown() {
  proc?.kill();
}

async function waitForPort(port: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://localhost:${port}`);
      // DynamoDB Local responds (even with an error status) once it's up.
      if (res.status) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`DynamoDB Local did not start listening on port ${port} within ${timeoutMs}ms`);
}
