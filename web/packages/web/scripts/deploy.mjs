// Differential S3 upload of the built site (dist/), adapted from the GameDevPortfolio deploy script.
// Config (env or packages/web/.env.deploy):
//   DEPLOY_BUCKET  (required)  S3 bucket name
//   DEPLOY_REGION  (default us-west-1)
//   DEPLOY_PREFIX  (optional)  sub-folder in the bucket
//   DEPLOY_DISTRIBUTION_ID (optional) CloudFront distribution to invalidate after upload
// Uses the standard AWS credential chain (AWS_PROFILE, env vars, ~/.aws).
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CloudFrontClient, CreateInvalidationCommand } from '@aws-sdk/client-cloudfront';
import { S3Client, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '.env.deploy');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const BUCKET = process.env.DEPLOY_BUCKET;
const REGION = process.env.DEPLOY_REGION || 'us-west-1';
const DISTRIBUTION_ID = process.env.DEPLOY_DISTRIBUTION_ID;
const PREFIX = (process.env.DEPLOY_PREFIX || '').replace(/^\/+|\/+$/g, '');
const LOCAL_DIR = join(root, 'dist');

if (!BUCKET) {
  console.error('Set DEPLOY_BUCKET (env or packages/web/.env.deploy).');
  process.exit(1);
}
if (!fs.existsSync(LOCAL_DIR)) {
  console.error('dist/ not found — run the build first.');
  process.exit(1);
}

const s3 = new S3Client({ region: REGION });
const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.mjs': 'application/javascript',
  '.ico': 'image/x-icon', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

async function listObjects() {
  const map = new Map();
  let token;
  do {
    const res = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, ContinuationToken: token }));
    for (const o of res.Contents ?? []) map.set(o.Key, o);
    token = res.NextContinuationToken;
  } while (token);
  return map;
}

function walk(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name), `${prefix}${e.name}/`) : [{ path: join(dir, e.name), key: `${prefix}${e.name}` }],
  );
}

const existing = await listObjects();
let uploaded = 0;
let skipped = 0;
for (const { path, key: rel } of walk(LOCAL_DIR)) {
  const key = PREFIX ? `${PREFIX}/${rel}` : rel;
  const body = fs.readFileSync(path);
  const md5 = createHash('md5').update(body).digest('hex');
  const old = existing.get(key);
  if (old && old.Size === body.length && old.ETag?.replace(/"/g, '') === md5) {
    skipped++;
    continue;
  }
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: body,
    ContentType: types[extname(path)] ?? 'binary/octet-stream',
    ContentDisposition: 'inline',
    // hashed assets are immutable; index.html must always revalidate
    CacheControl: rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  }));
  uploaded++;
  console.log(`uploaded ${key}`);
}
console.log(`Done. Uploaded ${uploaded}, skipped ${skipped} → s3://${BUCKET}/${PREFIX}`);

if (DISTRIBUTION_ID && uploaded > 0) {
  // CloudFront's API is global (served from us-east-1)
  const cf = new CloudFrontClient({ region: 'us-east-1' });
  const res = await cf.send(new CreateInvalidationCommand({
    DistributionId: DISTRIBUTION_ID,
    InvalidationBatch: {
      CallerReference: String(Date.now()),
      Paths: { Quantity: 1, Items: [`/${PREFIX ? `${PREFIX}/` : ''}*`] },
    },
  }));
  console.log(`Created CloudFront invalidation ${res.Invalidation?.Id} (${res.Invalidation?.Status})`);
} else if (DISTRIBUTION_ID) {
  console.log('No files changed — skipping CloudFront invalidation.');
}
