import 'dotenv/config';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';
import readline from 'readline';

puppeteer.use(StealthPlugin());

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const askQuestion = (query) => new Promise((resolve) => rl.question(query, resolve));

async function runLoginHelper() {
  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║     CLAUDE MULTI-ACCOUNT LOGIN HELPER            ║');
  console.log('╚══════════════════════════════════════════════════╝');

  // Gather accounts from .env
  const accounts = [];
  if (process.env.GOOGLE_EMAIL) {
    accounts.push({ email: process.env.GOOGLE_EMAIL });
  }
  for (let i = 1; i <= 10; i++) {
    const e = process.env[`GOOGLE_EMAIL_${i}`];
    if (e) accounts.push({ email: e });
  }

  if (accounts.length === 0) {
    console.log('❌ No GOOGLE_EMAIL accounts found in .env.');
    process.exit(1);
  }

  console.log(`Found ${accounts.length} account(s) to set up.\n`);

  for (let i = 0; i < accounts.length; i++) {
    const email = accounts[i].email;
    const profileName = email.replace(/[^a-zA-Z0-9]/g, '_');
    const userDataDir = path.join(process.cwd(), 'browser_profiles', profileName);

    console.log(`\n▶ [Account ${i + 1}/${accounts.length}] Setting up: ${email}`);
    console.log(`  Profile directory: ${userDataDir}`);

    const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    
    let browser;
    try {
      browser = await puppeteer.launch({
        headless: false,
        executablePath: chromePath,
        userDataDir: userDataDir,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--start-maximized',
          '--disable-blink-features=AutomationControlled'
        ],
        defaultViewport: null,
        ignoreDefaultArgs: ['--enable-automation']
      });

      const page = await browser.newPage();
      await page.goto('https://claude.ai/login', { waitUntil: 'domcontentloaded' });
      
      console.log(`\n================================================================`);
      console.log(`🚨 ACTION REQUIRED 🚨`);
      console.log(`Please use the opened browser to log into Claude.ai with:`);
      console.log(`Email: ${email}`);
      console.log(`================================================================`);
      
      await askQuestion('\n👉 Press ENTER here in the terminal *AFTER* you have fully logged in and can see the Claude chat interface...');

      await browser.close();
      console.log(`✅ Saved profile for ${email}\n`);
    } catch (e) {
      console.error(`Error with browser: ${e.message}`);
      if (browser) await browser.close();
    }
  }

  console.log('🎉 All accounts have been set up! The engine will now use these profiles automatically.');
  process.exit(0);
}

runLoginHelper();
