#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const pagesDir = path.join(__dirname, 'pages');

const files = fs.readdirSync(pagesDir)
  .filter(f => f.endsWith('.html'))
  .sort((a, b) => parseInt(a) - parseInt(b));

console.log(`Processing ${files.length} pages...`);

const data = {};
let warnings = 0;

function rewriteLinks(str) {
  return str
    // Page links: href="N.html" or href="N.html#anchor"
    .replace(/href="(\d+)\.html(#[^"]*)?"/g, (_, id, hash) =>
      `href="page.html?id=${id}${hash || ''}"`)
    // Parent paths
    .replace(/href="\.\.\/index\.html"/g, 'href="index.html"')
    .replace(/href="\.\.\/"/g, 'href="index.html"')
    .replace(/href="\.\.\/about\.html"/g, 'href="about.html"')
    // Asset paths (remove the ../ prefix)
    .replace(/src="\.\.\/images\//g, 'src="images/')
    .replace(/src="\.\.\/icons\//g, 'src="icons/')
    .replace(/href="\.\.\/icons\//g, 'href="icons/');
}

for (const file of files) {
  const id = path.basename(file, '.html');
  const html = fs.readFileSync(path.join(pagesDir, file), 'utf8');

  // Extract title
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/);
  const title = titleMatch ? titleMatch[1].trim() : '';

  // Extract breadcrumbs (format: <div class=breadcrumbs>...</div>)
  const bcMarker = '<div class=breadcrumbs>';
  const bcStart = html.indexOf(bcMarker);
  let breadcrumbs = '';
  if (bcStart !== -1) {
    const bcContentStart = bcStart + bcMarker.length;
    const bcEnd = html.indexOf('</div>', bcContentStart);
    breadcrumbs = html.slice(bcContentStart, bcEnd).trim();
  }

  // Extract main content (between <div class='main'> and the footer div)
  const mainMarker = "<div class='main'>";
  const footerMarker = '<div class="theme-colors footer">';
  const mainStart = html.indexOf(mainMarker);
  const mainEnd = html.indexOf(footerMarker);
  let body = '';
  if (mainStart !== -1 && mainEnd !== -1) {
    body = html.slice(mainStart + mainMarker.length, mainEnd).trim();
    // Strip the trailing </div> that closes the main div
    if (body.endsWith('</div>')) {
      body = body.slice(0, -6).trim();
    }
  } else {
    console.warn(`Warning: could not extract content from pages/${file}`);
    warnings++;
  }

  data[id] = {
    title,
    breadcrumbs: rewriteLinks(breadcrumbs),
    body: rewriteLinks(body),
  };
}

// Split into chunks of 1000 pages for faster loading
const CHUNK_SIZE = 1000;
const chunks = {};
for (const [id, page] of Object.entries(data)) {
  const chunkId = Math.floor(parseInt(id) / CHUNK_SIZE);
  if (!chunks[chunkId]) chunks[chunkId] = {};
  chunks[chunkId][id] = page;
}

// Output as .js files so they load via <script> tags on file:// without CORS issues.
// Each file calls __charmChunkLoaded(chunkId, data) which page-loader.js defines.
let totalSize = 0;
for (const [chunkId, chunkData] of Object.entries(chunks)) {
  const chunkFile = path.join(__dirname, `data-${chunkId}.js`);
  const json = JSON.stringify(chunkData);
  const js = `__charmChunkLoaded(${chunkId},${json});`;
  fs.writeFileSync(chunkFile, js);
  const sizeMB = (Buffer.byteLength(js, 'utf8') / 1024 / 1024).toFixed(2);
  totalSize += parseFloat(sizeMB);
  console.log(`  data-${chunkId}.js → ${Object.keys(chunkData).length} pages (${sizeMB} MB)`);
}

console.log(`Done! ${Object.keys(data).length} pages → ${Object.keys(chunks).length} chunk files (${totalSize.toFixed(2)} MB total)`);
if (warnings > 0) console.warn(`${warnings} pages had extraction warnings.`);
