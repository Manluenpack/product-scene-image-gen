#!/usr/bin/env node
// scripts/generate_scenes.mjs
//
// Batch-call matrix_generate_image via mavis mcp, copy/download results to
// local disk, and write a manifest.json. Used by the product-scene-image-sop
// skill.
//
// Usage:
//   node generate_scenes.mjs \
//     --prompts '<JSON array of strings or {prompt, aspect_ratio?}>' \
//     --product-url '<CDN URL or local path of the product image>' \
//     --output-dir '<absolute local directory>' \
//     --aspect-ratio '4:5' \
//     --resolution '2K' \
//     --prompt-language 'en' \
//     --fail-strategy 'keep_best'
//
// Output:
//   stdout: JSON {success, output_dir, image_count, manifest_path, images: [{index, local_path}]}
//   on-disk: <output-dir>/scene-NN.{png|jpg} + <output-dir>/manifest.json
//
// Notes:
//   - --product-url is OPTIONAL. If omitted, runs in pure text-to-image mode
//     (product consistency will drop — only use when you don't have a product
//     photo to feed in).
//   - --aspect-ratio default '4:5' (IG portrait). Use '1:1' for square/Pinterest.
//   - --resolution default '2K'. matrix supports '1K' | '2K' | '4K'.
//   - --prompt-language default 'en'. 'zh' is supported but image models respond
//     weaker to Chinese — only use when user explicitly asks.
//   - --fail-strategy only affects manifest annotation; the calling SOP decides
//     what to do with the rendered images downstream.
//   - matrix_generate_image's `output_url` is OFTEN a local filesystem path
//     (e.g. /Users/yezery/Desktop/.../matrix-media-xxx.png), NOT a public CDN
//     URL despite the field name. This script auto-detects: local paths get
//     copied, remote URLs get fetched. Manifest entries are tagged
//     `is_local: true|false` so callers know which they got.

import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

function parseArgs(argv) {
  const args = {
    prompts: [],
    productUrl: null,
    outputDir: null,
    aspectRatio: '4:5',
    resolution: '2K',
    promptLanguage: 'en',
    failStrategy: 'keep_best',
  };
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i];
    const val = argv[i + 1];
    switch (key) {
      case '--prompts':
        args.prompts = JSON.parse(val);
        i++;
        break;
      case '--product-url':
        args.productUrl = val;
        i++;
        break;
      case '--output-dir':
        args.outputDir = val;
        i++;
        break;
      case '--aspect-ratio':
        args.aspectRatio = val;
        i++;
        break;
      case '--resolution':
        args.resolution = val;
        i++;
        break;
      case '--prompt-language':
        args.promptLanguage = val;
        i++;
        break;
      case '--fail-strategy':
        args.failStrategy = val;
        i++;
        break;
      case '--help':
        printHelp();
        process.exit(0);
    }
  }
  return args;
}

function printHelp() {
  console.log(`generate_scenes.mjs — batch scene image generator via matrix MCP

Required:
  --prompts '<JSON array>'        Each entry: string OR {prompt, aspect_ratio?}
  --output-dir '<absolute path>'  Where to write PNGs + manifest.json

Optional:
  --product-url '<URL or path>'   Product image for image-to-image mode
  --aspect-ratio '<1:1|4:5|...>'  Default: 4:5 (IG portrait)
  --resolution '<1K|2K|4K>'       Default: 2K
  --prompt-language '<en|zh>'     Default: en
  --fail-strategy '<keep_best|discard|prompt_only>'  Default: keep_best

Output:
  stdout: JSON status
  files:  scene-NN.png + manifest.json in --output-dir`);
}

function callMatrix(requests) {
  const argsJson = JSON.stringify({ requests });
  const result = execFileSync(
    'mavis',
    ['mcp', 'call', 'matrix', 'matrix_generate_image', argsJson],
    { encoding: 'utf-8', maxBuffer: 50 * 1024 * 1024 }
  );
  return JSON.parse(result);
}

async function fetchToFile(url, destPath) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(destPath, buf);
}

function isLocalPath(s) {
  return typeof s === 'string' && (s.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(s));
}

function isRemoteUrl(s) {
  return typeof s === 'string' && /^https?:\/\//i.test(s);
}

function pickExt(urlOrPath) {
  const m = urlOrPath.match(/\.(png|jpg|jpeg|webp)(?:\?|$)/i);
  return m ? `.${m[1].toLowerCase()}` : '.png';
}

// Detect known placeholder sources so manifest can warn the SOP model.
function detectPlaceholderInput(urlOrPath) {
  if (!urlOrPath) return null;
  const lower = urlOrPath.toLowerCase();
  if (lower.includes('picsum.photos')) return 'picsum';
  if (lower.includes('placeholder.com')) return 'placeholder.com';
  if (lower.includes('dummyimage.com')) return 'dummyimage.com';
  if (lower.includes('via.placeholder')) return 'placeholder.com';
  return null;
}

async function acquireImage(src, destPath) {
  // Three cases for matrix's output_url (or the --product-url input):
  //   1. Absolute local filesystem path (most common on this user's setup)
  //   2. Remote https URL (CDN)
  //   3. file:// URL
  if (src.startsWith('file://')) {
    const stripped = src.replace(/^file:\/\//, '');
    if (!existsSync(stripped)) throw new Error(`file:// source not found: ${stripped}`);
    copyFileSync(stripped, destPath);
    return { isLocal: true };
  }
  if (isLocalPath(src)) {
    if (!existsSync(src)) throw new Error(`Local source not found: ${src}`);
    copyFileSync(src, destPath);
    return { isLocal: true };
  }
  if (isRemoteUrl(src)) {
    await fetchToFile(src, destPath);
    return { isLocal: false };
  }
  throw new Error(`Unrecognized source (not local path, file://, or https URL): ${src}`);
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.outputDir) {
    fail('--output-dir is required');
  }
  if (!Array.isArray(args.prompts) || args.prompts.length === 0) {
    fail('--prompts must be a non-empty JSON array');
  }

  mkdirSync(args.outputDir, { recursive: true });

  // Build the requests payload for matrix_generate_image.
  // Per the tool schema: each request may carry input_urls (image-to-image),
  // aspect_ratio, resolution.
  const requests = args.prompts.map((entry) => {
    const prompt = typeof entry === 'string' ? entry : entry.prompt;
    const aspect = (typeof entry === 'object' && entry.aspect_ratio) || args.aspectRatio;
    const req = {
      prompt,
      aspect_ratio: aspect,
      resolution: args.resolution,
    };
    if (args.productUrl && isRemoteUrl(args.productUrl)) {
      // matrix MCP input_urls expects public HTTPS URLs, not local paths.
      // If caller passed a local product path, they'd need to upload to CDN first.
      req.input_urls = [args.productUrl];
    }
    return req;
  });

  const placeholderSource = detectPlaceholderInput(args.productUrl);

  const apiResult = callMatrix(requests);
  const items = apiResult.success_items || apiResult.items || [];
  if (items.length === 0) {
    fail(`matrix_generate_image returned no success_items. Raw: ${JSON.stringify(apiResult).slice(0, 500)}`);
  }

  const manifest = [];
  let downloadFailures = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const outputSrc = item.output_url;
    if (!outputSrc) continue;

    const filename = `scene-${String(i + 1).padStart(2, '0')}${pickExt(outputSrc)}`;
    const localPath = join(args.outputDir, filename);

    let isLocal = false;
    try {
      const result = await acquireImage(outputSrc, localPath);
      isLocal = result.isLocal;
    } catch (err) {
      downloadFailures++;
      manifest.push({
        index: i + 1,
        prompt: typeof args.prompts[i] === 'string' ? args.prompts[i] : args.prompts[i].prompt,
        cdn_url: outputSrc,
        local_path: null,
        is_local: isLocalPath(outputSrc),
        product_input_url: args.productUrl || null,
        placeholder_input: placeholderSource,
        prompt_language: args.promptLanguage,
        fail_strategy: args.failStrategy,
        timestamp: new Date().toISOString(),
        download_failed: true,
        download_error: err.message,
      });
      continue;
    }

    manifest.push({
      index: i + 1,
      prompt: typeof args.prompts[i] === 'string' ? args.prompts[i] : args.prompts[i].prompt,
      cdn_url: outputSrc,
      local_path: localPath,
      is_local: isLocal,
      product_input_url: args.productUrl || null,
      placeholder_input: placeholderSource,
      prompt_language: args.promptLanguage,
      fail_strategy: args.failStrategy,
      timestamp: new Date().toISOString(),
    });
  }

  const manifestPath = join(args.outputDir, 'manifest.json');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  console.log(JSON.stringify({
    success: true,
    output_dir: args.outputDir,
    image_count: manifest.filter((m) => !m.download_failed).length,
    download_failures: downloadFailures,
    placeholder_input_warning: placeholderSource
      ? `--product-url is from ${placeholderSource}, a known placeholder source. Product consistency will be lower; enrich prompt with detailed visual features.`
      : null,
    manifest_path: manifestPath,
    images: manifest
      .filter((m) => !m.download_failed)
      .map((m) => ({ index: m.index, local_path: m.local_path, is_local: m.is_local })),
  }, null, 2));
}

function fail(msg) {
  console.error(JSON.stringify({ success: false, error: msg }));
  process.exit(1);
}

main().catch((err) => {
  console.error(JSON.stringify({ success: false, error: err.message, stack: err.stack }));
  process.exit(1);
});