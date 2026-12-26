// Records the draft demo video from the built app running on localhost:4173/solvent/ against BSC testnet.
// The wallet on screen is a stand-in: it signs in this process with the testnet keys in ../.env and shows no
// pop-ups. It is labelled as such in every frame. Every transaction and decryption in the video is real.
//   1. serve web/dist under /solvent/ on port 4173   2. npm run record   -> exports/solvent-demo.mp4
// Needs Google Chrome, ffmpeg and the macOS `say` command.
// A take ends with the demo INSOLVENT: add the 5,000 back from the operator desk afterwards.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createPublicClient, createWalletClient, http } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';

const APP = process.env.APP_URL ?? 'http://localhost:4173/solvent/';
const VOICE = process.env.VOICE ?? 'Samantha';
// Set FFMPEG_DIR to use an ffmpeg that is not the one on PATH.
const bin = (name) => (process.env.FFMPEG_DIR ? `${process.env.FFMPEG_DIR}/${name}` : name);
const deployment = JSON.parse(readFileSync(new URL('../web/src/deployment.json', import.meta.url), 'utf8'));
const operator = privateKeyToAccount(process.env.DEPLOYER_PK);
const dan = privateKeyToAccount(process.env.DAN_PK);
const newCustomer = privateKeyToAccount(generatePrivateKey()).address;

// ---- stand-in wallet: demo contracts and Solvent permits only ----
const transport = http('https://bsc-testnet-rpc.publicnode.com');
const rpc = createPublicClient({ chain: bscTestnet, transport });
let acting = operator;
async function wallet(method, params) {
  if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [acting.address.toLowerCase()];
  if (method === 'eth_chainId') return '0x61';
  if (method === 'wallet_switchEthereumChain') return null;
  if (method === 'wallet_requestPermissions') return [];
  if (method === 'eth_sendTransaction') {
    const tx = params[0];
    const to = String(tx.to).toLowerCase();
    const demo = [deployment.solvent, deployment.token].map((a) => a.toLowerCase());
    if (!demo.includes(to) || BigInt(tx.value ?? 0) !== 0n) throw new Error('refused: not a demo contract call');
    return createWalletClient({ account: acting, chain: bscTestnet, transport }).sendTransaction({ to: tx.to, data: tx.data });
  }
  if (method === 'eth_signTypedData_v4') {
    const data = JSON.parse(params[1]);
    if (data.primaryType !== 'UserDecryptRequestVerification') throw new Error('refused: not a decrypt permit');
    const { EIP712Domain, ...types } = data.types;
    return acting.signTypedData({ domain: data.domain, types, primaryType: data.primaryType, message: data.message });
  }
  return rpc.request({ method, params });
}

// ---- narration: one clip per sentence, made before the browser starts ----
const SCRIPT = {
  title: ['Exchanges usually reveal they are short only when withdrawals freeze.',
    'Solvent shows whether the reserve covers every listed customer, without publishing a single balance.'],
  board: ['Anyone can open this page, with no wallet.',
    'The reserve is public. Each balance is encrypted, and these strings are all the chain holds.',
    'Green means the contract has checked a proof that the reserve covers the encrypted total.'],
  post: ['Now the operator adds a customer who is owed seven hundred and fifty.',
    'The amount is encrypted in the browser before it leaves, so the chain only receives ciphertext.',
    'As soon as the books change, the badge turns amber. An old answer never stays green.',
    'Zama\u2019s network decrypts just one thing, the yes or no, and the contract verifies its proof.'],
  dan: ['This is Dan, a customer. Dan\u2019s own records say five hundred.',
    'Dan signs a free permit, and only this browser learns the amounts.',
    'Today it matches. But one earlier answer counted zero for Dan.',
    'Before this recording, the operator lowered the entry for one check and then restored it.',
    'Every past entry stays stored, so it cannot be hidden.'],
  shot: ['Now the operator takes five thousand out of the reserve.',
    'The badge turns amber at once.',
    'The network is checking the encrypted total against what is left.'],
  red: ['Insolvent, proven on chain. And still not one balance has appeared.'],
  limits: ['Public: the answer, the reserve, who is listed, and who asked to decrypt.',
    'The proof covers listed entries only, and each answer reveals one bit about the total.',
    'This is an unaudited testnet build with a mock token.'],
  end: [['Solvent. Built with Zama FHE on BNB Smart Chain.', 'Solvent. Built with Zama F H E on BNB Smart Chain.']],
};
const build = fileURLToPath(new URL('./build/', import.meta.url));
const exports_ = fileURLToPath(new URL('./exports/', import.meta.url));
rmSync(build, { recursive: true, force: true });
mkdirSync(build + 'frames', { recursive: true });
mkdirSync(exports_, { recursive: true });
const clips = {};
for (const [scene, sentences] of Object.entries(SCRIPT)) {
  clips[scene] = sentences.map((sentence, i) => {
    const [text, spoken = text] = [sentence].flat();
    const file = `${build}${scene}-${i}.aiff`;
    execFileSync('say', ['-v', VOICE, '-r', '178', '-o', file, spoken]);
    const seconds = Number(execFileSync(bin('ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));
    return { text, file, seconds };
  });
}

// ---- browser ----
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
await page.exposeFunction('__wallet', async (method, params) => {
  try { return { result: await wallet(method, params) }; } catch (e) { return { error: e.shortMessage ?? e.message }; }
});
await page.addInitScript(() => {
  window.ethereum = {
    on() {}, removeListener() {},
    async request({ method, params }) {
      const r = await window.__wallet(method, params ?? []);
      if (r.error) throw new Error(r.error);
      return r.result;
    },
  };
});

const overlay = () => page.evaluate(() => {
  if (document.getElementById('cap')) return;
  document.head.insertAdjacentHTML('beforeend', `<style>
    main { zoom: 1.12; padding-bottom: 14rem !important; }
    #cap { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); max-width: 1000px; width: max-content;
      background: rgba(0,0,0,.86); color: #fff; font: 600 24px/1.35 system-ui; padding: 10px 18px; border-radius: 10px; text-align: center; z-index: 9 }
    #cap:empty { display: none }
    #tag { position: fixed; right: 12px; top: 12px; background: #3b2e00; color: #ffd866; border: 1px solid #9a6700;
      font: 600 13px system-ui; padding: 6px 10px; border-radius: 8px; z-index: 9; text-align: right }
    #dot { position: fixed; width: 22px; height: 22px; margin: -11px; border-radius: 50%; background: rgba(255,255,255,.35);
      border: 2px solid #fff; z-index: 10; transition: left .5s, top .5s, transform .15s; left: 640px; top: 700px }
  </style>`);
  document.body.insertAdjacentHTML('beforeend', '<div id="cap"></div><div id="tag">BSC testnet \u00b7 mock token<br>Stand-in test wallet: no wallet pop-ups</div><div id="dot"></div>');
});

const marks = [];
const caption = (text) => page.evaluate((t) => { document.getElementById('cap').textContent = t; }, text);
const sleep = (ms) => page.waitForTimeout(ms);
async function say(scene, i) {
  const clip = clips[scene][i];
  await caption(clip.text);
  marks.push({ file: clip.file, at: Date.now() / 1000 });
  await sleep(clip.seconds * 1000 + 250);
}
async function click(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  await page.evaluate(([x, y]) => { const d = document.getElementById('dot'); d.style.left = x + 'px'; d.style.top = y + 'px'; }, [box.x + box.width / 2, box.y + box.height / 2]);
  await sleep(650);
  await locator.click();
}
const scrollTo = (selector, nth = 0, block = 'start') => page.evaluate(([s, n, b]) => document.querySelectorAll(s)[n]?.scrollIntoView({ behavior: 'smooth', block: b }), [selector, nth, block]);
const badge = (text, timeout = 120000) => page.locator('.badge', { hasText: new RegExp(`^${text}$`) }).first().waitFor({ timeout });
const button = (name) => page.getByRole('button', { name, exact: true });
// Keep what is about to be clicked clear of the caption at the bottom.
const center = async (locator) => {
  await locator.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  await sleep(1000);
};

async function card(html) {
  await page.setContent(`<body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0d1117;color:#e6edf3;font-family:system-ui;text-align:center">${html}</body>`);
  await overlay();
  await page.evaluate(() => { document.getElementById('dot').remove(); });
}

// First frame is the title card; recording starts once it is up.
await card('<h1 style="font-size:84px;margin:0">Solvent</h1><p style="font-size:30px;max-width:900px">Proves an exchange holds enough to cover its customers, without showing any balance.</p><p style="color:#8b949e;font-size:22px">BNB Privacy Hackathon \u00b7 Zama track</p>');
const cdp = await context.newCDPSession(page);
const frames = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const file = `${build}frames/${String(frames.length).padStart(6, '0')}.jpg`;
  writeFileSync(file, Buffer.from(data, 'base64'));
  frames.push({ file, at: metadata.timestamp });
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1920, maxHeight: 1080 });
await sleep(400);
await say('title', 0);
await say('title', 1);

// Public board, no session yet.
await page.goto(APP);
await overlay();
await badge('SOLVENT');
await say('board', 0);
await say('board', 1);
await say('board', 2);

// Operator posts one new customer.
await click(button('Connect wallet'));
await page.locator('textarea').waitFor();
await center(button('Encrypt and post balances'));
await click(page.locator('textarea'));
await page.locator('textarea').fill(`${newCustomer}, 750`);
await say('post', 0);
await click(button('Encrypt and post balances'));
await say('post', 1);
await badge('UNVERIFIED');
await scrollTo('section.card', 0);
await say('post', 2);
await say('post', 3);
await badge('SOLVENT');
await sleep(1500);

// Dan checks their own entry.
acting = dan;
await scrollTo('header');
await sleep(700);
await click(page.locator('header button'));
await page.getByRole('heading', { name: 'Your entry' }).waitFor();
await scrollTo('section.card', 1);
await sleep(800);
await click(page.locator('label input'));
await page.locator('label input').pressSequentially('500', { delay: 120 });
await say('dan', 0);
await click(button('Open my entries'));
await say('dan', 1);
await page.getByText('less than your records').waitFor({ timeout: 90000 });
await page.getByText('less than your records').scrollIntoViewIfNeeded();
await say('dan', 2);
await say('dan', 3);
await say('dan', 4);

// Money shot: the reserve drops below what is owed.
acting = operator;
await scrollTo('header');
await sleep(700);
await click(page.locator('header button'));
await page.locator('input[placeholder="Amount in mUSD"]').waitFor();
await page.getByRole('heading', { name: 'Your entry' }).waitFor();
await center(button('Take from reserve'));
await click(page.locator('input[placeholder="Amount in mUSD"]'));
await page.locator('input[placeholder="Amount in mUSD"]').fill('5000');
await say('shot', 0);
await click(button('Take from reserve'));
await scrollTo('header');
await badge('UNVERIFIED');
await say('shot', 1);
await say('shot', 2);
await badge('INSOLVENT');
await say('red', 0);
await sleep(3500);

await card('<table style="font-size:26px;text-align:left;border-spacing:28px 14px"><tr><th>Value</th><th>Who can read it</th></tr><tr><td>A customer\u2019s balance</td><td>That customer, and the operator who typed it</td></tr><tr><td>The total owed</td><td>Nobody through the protocol</td></tr><tr><td>Covered or not, reserve, customer addresses</td><td>Everyone</td></tr><tr><td>Who asked to decrypt their entry</td><td>Everyone</td></tr></table>');
await say('limits', 0);
await say('limits', 1);
await say('limits', 2);
await card(`<h1 style="font-size:64px;margin:0">Solvent</h1><p style="font-size:26px">Zama FHE \u00b7 BNB Smart Chain testnet</p><p style="font-size:22px;color:#8b949e;font-family:ui-monospace">${deployment.solvent}</p>`);
await say('end', 0);
await sleep(1200);

const end = Date.now() / 1000;
await cdp.send('Page.stopScreencast');
await browser.close();

// ---- assemble ----
const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max((frames[i + 1]?.at ?? end) - f.at, 0.001).toFixed(4)}`);
list.push(`file '${frames.at(-1).file}'`);
writeFileSync(build + 'frames.txt', list.join('\n') + '\n');
const start = frames[0].at;
const inputs = marks.flatMap((m) => ['-i', m.file]);
const delays = marks.map((m, i) => `[${i + 1}:a]adelay=${Math.max(Math.round((m.at - start) * 1000), 0)}:all=1[a${i}]`).join(';');
const mix = `${delays};${marks.map((_, i) => `[a${i}]`).join('')}amix=inputs=${marks.length}:normalize=0,loudnorm=I=-16:TP=-1.5[a]`;
execFileSync(bin('ffmpeg'), ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', build + 'frames.txt', ...inputs,
  '-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-vf', 'scale=1920:1080,fps=30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
  '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-b:a', '160k', '-shortest', '-movflags', '+faststart', exports_ + 'solvent-demo.mp4']);
writeFileSync(build + 'report.json', JSON.stringify({ seconds: end - start, frames: frames.length, newCustomer, pageErrors,
  marks: marks.map((m) => ({ file: m.file.split('/').at(-1), at: +(m.at - start).toFixed(1) })) }, null, 2));
console.log(`recorded ${(end - start).toFixed(1)} s, ${frames.length} frames, page errors: ${pageErrors.length}`);
process.exit(0);
