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

async function runSetup() {
  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║     CLAUDE MULTI-ACCOUNT SETUP WIZARD            ║');
  console.log('╚══════════════════════════════════════════════════╝');
  console.log('This wizard will help you set up persistent browser profiles.');
  console.log('You can run this on any laptop to add more accounts.\n');

  const profilesDir = path.join(process.cwd(), 'browser_profiles');
  if (!fs.existsSync(profilesDir)) {
    fs.mkdirSync(profilesDir, { recursive: true });
  }

  while (true) {
    const email = await askQuestion('\n👉 Enter the Google Email you want to set up (or press Enter to quit): ');
    
    if (!email || email.trim() === '') {
      console.log('\n✅ Setup complete! The engine will now use these profiles automatically.');
      break;
    }

    const safeEmail = email.trim().replace(/[^a-zA-Z0-9]/g, '_');
    const userDataDir = path.join(profilesDir, safeEmail);

    console.log(`\n▶ Launching browser for: ${email}`);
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
      console.log(`🚨 ACTION REQUIRED: Log into Claude.ai with ${email} in the browser.`);
      console.log(`Waiting for you to finish login... (Will auto-detect)`);
      console.log(`================================================================`);
      
      // Auto-detect when login is complete
      await page.waitForFunction(
        () => {
          const input = document.querySelector('div[contenteditable="true"], textarea[placeholder], [enterkeyhint="send"]');
          const isAuthPage = window.location.href.includes('/login') || window.location.href.includes('/auth');
          return !!input && !isAuthPage;
        },
        { timeout: 0 } // Wait indefinitely until they finish
      );

      console.log(`\n✅ Login detected for ${email}! Saving session...`);
      await page.waitForTimeout(2000);
      await browser.close();
      console.log(`✅ Profile securely saved at: browser_profiles/${safeEmail}\n`);

    } catch (e) {
      console.error(`Error with browser: ${e.message}`);
      if (browser) await browser.close();
    }
  }

  process.exit(0);
}

runSetup();
