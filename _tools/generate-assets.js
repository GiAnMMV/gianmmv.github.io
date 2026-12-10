const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const puppeteer = require('puppeteer-core');
const { marked } = require('marked');
const { load: ymlLoad, dump: ymlDump } = require('js-yaml');
const { load: cheerioLoad } = require('cheerio');
const { setTimeout } = require('timers/promises');

const { getPuzzleId } = require('./sudokupad-id-generator.js');

const ROOT_DIR = path.resolve(__dirname, '..');

const puzzlesDir = path.join(ROOT_DIR, '_puzzles');
const jsonDir = path.join(ROOT_DIR, '_tools', 'sudokupad');
const imgDir = path.join(ROOT_DIR, 'assets', 'images');

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const WIDTH = 1200;
const HEIGHT = 630;

const YML_KEYS = [
  "title",
  "creation_date",
  "difficulty",
  "order",
  "sudokupad_url",
  "lmd_id",
  "rules"
]

let fetchTimer = Date.now();
async function timedFetch(...args) {
  await setTimeout(Math.max(fetchTimer - Date.now(), 0));
  fetchTimer = Date.now() + 5000 + Math.floor(5*(Math.random()*2-1));
  return await fetch(...args);
}

function ymlFromSlug(slug) {
  if (!slug) throw new Error('Slug must be defined.');
  return ymlLoad(fs.readFileSync(path.join(puzzlesDir, slug + '.md'), 'utf-8')
    .trim().slice(0, -3));
}

function writeYml(yml, slug) {
  const sortedYml = Object.fromEntries(YML_KEYS.map(k => [k, yml[k]]));
  Object.assign(sortedYml, yml);

  fs.writeFileSync(
    path.join(puzzlesDir, slug + '.md'),
    ('---\n' + ymlDump(sortedYml, {lineWidth: -1, quoteStyle: 'double'}) + '---')
      .replace(/\r?\n/g, '\r\n'),
    'utf-8'
  );
}

const allSlugs = fs.readdirSync(puzzlesDir)
  .filter(f => f.endsWith('.md'))
  .map(f => f.replace(/\.md$/, ''));

function getChangedSlugs() {
  try {
    let output = execSync('git diff --name-only HEAD', { encoding: 'utf-8' });
    const changedFiles = output.split('\n').filter(Boolean);

    const linkSlugs = new Set();
    const ogSlugs = new Set();

    changedFiles.forEach(file => {
      file = path.join(ROOT_DIR, file);
      if (file.startsWith(jsonDir) && file.endsWith('.json')) {
        linkSlugs.add(path.basename(file, '.json'));
      }
      if (file.startsWith(puzzlesDir) && file.endsWith('.md')) {
        ogSlugs.add(path.basename(file, '.md'));
        linkSlugs.add(path.basename(file, '.md'));
      }
      if (file.startsWith(imgDir) && file.endsWith('.svg')) {
        ogSlugs.add(path.basename(file, '.svg'));
      }
    });

    return {
      linkSlugs: Array.from(linkSlugs).filter(slug => allSlugs.includes(slug)),
      ogSlugs: Array.from(ogSlugs).filter(slug => allSlugs.includes(slug))
    };
  } catch (e) {
    return null
  }
}

function rulesToPlain(slug, yml = ymlFromSlug(slug)) {
  const rules_html = marked(yml.rules)
    .replace(/^\s+|\s+$/gm, '')
    .replace(/[\r\n]+/g, '');

  const $ = cheerioLoad(rules_html);

  $('ol').each((_, ol) => {
    const depth = $(ol).parents('li').length;
    $(ol).children('li').each((index, li) => {
      $(li).prepend(`${'\xa0'.repeat(depth*2)}${index + 1})\xa0`);
    });
  });

  $('ul').each((_, ul) => {
    const depth = $(ul).parents('li').length;
    $(ul).children('li').each((_, li) => {
      $(li).prepend(`${'\xa0'.repeat(depth*2)}-\xa0`);
    });
  });

  $('p, br, li').each((_, el) => {
    $(el).prepend('\n');
  });

  return $('body').text().trim();
}

async function getShortLink(jsonData) {
  try {
    const response = await timedFetch('https://sudokupad.app/admin/createlink', {
      method: 'POST',
      body: `{"puzzle":"${getPuzzleId(jsonData)}"}`
    }).then(h => h.json());
    if (response.result === "success" && response.shortid) {
      const link = "https://sudokupad.app/" + response.shortid;
      console.log(`Generated short URL for ${slug}: ${link}`);
      return link;
    }
    else {
      console.log(response.result);
      throw new Error("No short URL could be generated")
    }
  } catch (err) {
    console.error("Failed to generate short URL:", err);
    return null;
  }
}

const PROMOTE_TEXT = 'Check out my other puzzles at gianmmv.github.io/puzzles';

async function processSingleLink(slug) {
  const mdPath = path.join(puzzlesDir, slug + '.md');
  const jsonPath = path.join(jsonDir, slug + '.json');
  const yml = ymlFromSlug(slug);

  if (!fs.existsSync(jsonPath) || !fs.existsSync(mdPath)) return;

  const jsonData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  {
    const m = jsonData.metadata;
    m.title = yml.title;
    m.rules = rulesToPlain(slug, yml);
    m.author = 'GiAnMMV';
    m.msgcorrect += '\n\n' + PROMOTE_TEXT;
  }
  const shortUrl = await getShortLink(jsonData);

  if (shortUrl) {
    yml.sudokupad_url = shortUrl;
    writeYml(yml, slug);
  }
}

async function generateOGImage(slug, browser) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();

  try {
    await page.setViewport({ width: WIDTH, height: HEIGHT });

    const cleanSvg = fs.readFileSync(path.join(imgDir, slug + '.svg'), 'utf-8').trim();
    const yml = ymlLoad(fs.readFileSync(path.join(puzzlesDir, slug + '.md'), 'utf-8').trim().slice(0, -3));

    const fullHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body {
            background: #fff;
            margin: 0; padding: 2rem; width: ${WIDTH}px; height: ${HEIGHT}px;
            font-family: Arial, sans-serif; box-sizing: border-box;
            font-size: 1.25em;
            display: flex;
            flex-direction: column;
          }
          h1 { margin-block: .25em; }
          h1 span { font-size: 1.25rem; font-weight: normal; }
          .container { display: flex; flex: 1; height: 95%; }
          .left-col { width: 500px; display: flex; justify-content: center; align-items: flex-start; }
          .left-col svg { width: 100%; height: auto; display: block; }
          .right-col { width: 700px; max-height: 100%; }
          p { display: inline; }
        </style>
      </head>
      <body>
        <h1>${yml.title} <span>(${'\u2605'.repeat(yml.difficulty).padEnd(5, '\u2606')})</span></h1>
        <div class="container">
          <div class="left-col">
            ${cleanSvg}
          </div>
          <div class="right-col">
            ${marked(yml.rules)}
          </div>
        </div>
      </body>
      <script>
        const el = document.querySelector('.right-col');
        if (el.scrollHeight > el.clientHeight) {
          el.style.columnCount = '2';
          el.style.columnGap = '1rem';
          el.style.columnFill = 'auto';
        }
      </script>
      </html>
    `;

    await page.setContent(fullHtml);

    const outputPath = path.join(imgDir, 'og', slug + '.png');

    await page.screenshot({
      path: outputPath,
      clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT }
    });

    console.log(`Image created: ${outputPath}`);
  } finally {
    if (context)
      await context.close();
  }
}

function addSolutionToSvg(slug) {
  const puzzle = JSON.parse(fs.readFileSync(ROOT_DIR + '\\_tools\\sudokupad\\' + slug + '.json'));
  const solution = puzzle.metadata.solution;
  const w = puzzle.cells[0].length;

  const res = ['', '', '  <g id="solution" text-anchor="middle" dominant-baseline="central" font-size=".8" font-family="Arial, Helvetica, sans-serif" fill="#1d6ae5" visibility="hidden">'];
  [...solution].forEach((v, i) => {
    const x = i % w, y = Math.floor(i / w);
    if (puzzle.cells[y][x].value) return;
    res.push(`    <text x="${x + .5}" y="${y + .5}">${v}</text>`);
  });
  res.push('  </g>');

  const svg = fs.readFileSync(ROOT_DIR + `\\assets\\images\\${slug}.svg`, 'utf-8')
    .replace(/\s+<g id="solution".+?<\/g>\s+|(?=<\/svg>)/s, res.join('\r\n') + '\r\n');

  fs.writeFileSync(ROOT_DIR + `\\assets\\images\\${slug}.svg`, svg, 'utf-8');
}

async function main() {
  const rawArgs = process.argv.slice(2);
  const flags = new Set(rawArgs.filter(arg => arg.startsWith('--')));
  const positionalArgs = rawArgs.filter(arg => !arg.startsWith('--'));

  const isOgOnly = flags.has('--og-only');
  const isLinkOnly = flags.has('--link-only');
  if (isOgOnly && isLinkOnly) {
    throw new Error("Specified flags are exclusive.");
  }


  let linkSlugsToProcess = [];
  let ogSlugsToProcess = [];

  if (positionalArgs.length === 0) {
    const changed = getChangedSlugs();
    if (changed) {
      linkSlugsToProcess = changed.linkSlugs;
      ogSlugsToProcess = changed.ogSlugs;
    } else {
      linkSlugsToProcess = allSlugs;
      ogSlugsToProcess = allSlugs;
    }
  } else if (positionalArgs[0] === '.') {
    linkSlugsToProcess = allSlugs;
    ogSlugsToProcess = allSlugs;
  } else {
    linkSlugsToProcess = positionalArgs;
    ogSlugsToProcess = positionalArgs;
  }

  if (isOgOnly) {
    linkSlugsToProcess = [];
  } else if (isLinkOnly) {
    ogSlugsToProcess = [];
  }

  if (linkSlugsToProcess.length > 0) {
    for (const slug of linkSlugsToProcess) {
      addSolutionToSvg(slug);
      await processSingleLink(slug);
    }
  }

  if (ogSlugsToProcess.length > 0) {
    const browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      headless: true
    });

    try {
      for (const slug of ogSlugsToProcess) {
        await generateOGImage(slug, browser);
      }
    } finally {
      await browser.close();
    }
  }

  if (linkSlugsToProcess.length === 0 && ogSlugsToProcess.length === 0) {
    console.log("Nothing to update.");
  }
}

if (require.main === module) {
  main().catch(console.error);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { timedFetch, ymlFromSlug, writeYml };
}