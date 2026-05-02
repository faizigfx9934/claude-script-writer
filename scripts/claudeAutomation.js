import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';

// Use stealth plugin to avoid bot detection
puppeteer.use(StealthPlugin());

export class ClaudeAutomation {
  constructor(profileName) {
    this.profileName = profileName;
    this.browser = null;
    this.page = null;
  }

  async launch() {
    console.log(`Launching Chrome for profile: ${this.profileName}`);
    
    // Use the multi-profile directory
    const userDataDir = path.join(process.cwd(), 'browser_profiles', this.profileName);
    // Common Windows path for Google Chrome
    const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

    try {
      this.browser = await puppeteer.launch({
        headless: false,
        executablePath: chromePath, // Use real Chrome
        userDataDir: userDataDir, 
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--start-maximized',
          '--disable-blink-features=AutomationControlled',
          '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
          '--disable-infobars', // Remove "controlled by automation" bar
          '--no-first-run',
          '--no-service-autorun',
          '--password-store=basic'
        ],
        defaultViewport: null,
        ignoreDefaultArgs: ['--enable-automation'],
        appMode: false
      });
      console.log('✓ Browser launched successfully');
      this.page = await this.browser.newPage();
      this.page.setDefaultTimeout(60000);
      
      // CRITICAL: Manually strip the webdriver flag to hide from Cloudflare
      await this.page.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => false });
      });
      
      // Randomize User Agent to look more human
      await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
    } catch (error) {
      console.error('Failed to launch browser:', error.message);
      throw error;
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
    }
  }

  async findAndClickByText(texts, tag = 'button, a') {
    return await this.page.evaluate((texts, tag) => {
      const elements = Array.from(document.querySelectorAll(tag));
      const match = elements.find(el =>
        texts.some(t => el.textContent.trim().toLowerCase().includes(t.toLowerCase()))
      );
      if (match) { match.click(); return true; }
      return false;
    }, texts, tag);
  }

  async loginWithGoogle() {
    try {
      console.log('Navigating to Claude.ai...');
      await this.page.goto('https://claude.ai', { waitUntil: 'networkidle2', timeout: 30000 });
      await this.page.waitForTimeout(3000);

      console.log('Waiting for manual login / chat interface...');
      console.log('Please solve any captchas and log in if required.');
      
      // Wait to verify the chat input is visible (meaning we are logged in)
      await this.page.waitForFunction(
        () => {
          const input = document.querySelector('div[contenteditable="true"], textarea[placeholder], [enterkeyhint="send"]');
          const isAuthPage = window.location.href.includes('/login') || window.location.href.includes('/auth');
          return !!input && !isAuthPage;
        },
        { timeout: 30000 } // Wait 30 seconds
      );

      console.log('✓ Chat interface detected. Proceeding...');
      await this.page.waitForTimeout(3000);
      return true;
    } catch (error) {
      console.error('Login detection failed:', error.message);
      return false;
    }
  }

  async waitForResponse() {
    console.log('Waiting for Claude to finish writing...');
    try {
      await this.page.waitForFunction(() => {
        // Detect limit errors on page
        const pageText = document.body.innerText.toLowerCase();
        if (pageText.includes('message limit reached') || 
            pageText.includes('out of messages') ||
            pageText.includes('please try again later')) {
          document.body.setAttribute('data-claude-limit', 'true');
          return true;
        }

        const stopBtn = document.querySelector('button[aria-label*="Stop"], button[data-testid*="stop"], [aria-label*="Interrupt"]');
        const isStreaming = document.querySelector('[data-is-streaming="true"]');
        return !stopBtn && !isStreaming;
      }, { timeout: 180000, polling: 2000 });
      
      const isLimit = await this.page.evaluate(() => document.body.getAttribute('data-claude-limit') === 'true');
      if (isLimit) {
        throw new Error('CLAUDE_LIMIT_REACHED');
      }

      await this.page.waitForTimeout(3000);
      console.log('✓ Claude finished response.');
    } catch (e) {
      if (e.message.includes('CLAUDE_LIMIT_REACHED')) {
        throw e;
      }
      console.warn('Wait for response timed out or failed, proceeding anyway...');
    }
  }

  async pasteMessage(message) {
    try {
      console.log('Pasting large message/SOP...');
      await this.page.waitForFunction(() => {
        return document.querySelector('div[contenteditable="true"], textarea[placeholder], div[data-testid="chat-input"], [enterkeyhint="send"]');
      }, { timeout: 30000 });

      const inputSelector = 'div[contenteditable="true"], textarea';
      await this.page.focus(inputSelector);
      
      // Use evaluate to inject the text directly into the contenteditable div
      // This is much faster than typing and avoids truncation/errors for large SOPs
      await this.page.evaluate((text) => {
        const input = document.querySelector('div[contenteditable="true"]');
        if (input) {
          // Trigger input events so the UI knows there is content
          input.focus();
          document.execCommand('insertText', false, text);
        } else {
          const textarea = document.querySelector('textarea');
          if (textarea) {
            textarea.value = text;
            textarea.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
      }, message);

      await this.page.waitForTimeout(1000);
      await this.page.keyboard.press('Enter');
      await this.page.waitForTimeout(4000);
      await this.waitForResponse();
      
      return await this.getLastMessage();
    } catch (error) {
      console.error('Error pasting message:', error.message);
      if (error.message.includes('CLAUDE_LIMIT_REACHED')) throw error;
      return null;
    }
  }

  async getLastMessage() {
    return await this.page.evaluate(() => {
      const messages = Array.from(document.querySelectorAll('.font-claude-message, [class*="assistant"], [data-testid*="message"]'));
      if (messages.length === 0) {
        const all = document.querySelectorAll('div.prose, div[class*="prose"]');
        return all[all.length - 1]?.innerText || '';
      }
      return messages[messages.length - 1]?.innerText || '';
    });
  }

  async sendMessage(message) {
    try {
      await this.page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const ackBtn = buttons.find(b => b.innerText.includes('Acknowledge') || b.innerText.includes('I understand'));
        if (ackBtn) ackBtn.click();
      });

      await this.page.waitForFunction(() => {
        return document.querySelector('div[contenteditable="true"], textarea[placeholder], div[data-testid="chat-input"], [enterkeyhint="send"]');
      }, { timeout: 30000 });

      const inputSelector = 'div[contenteditable="true"], textarea';
      await this.page.click(inputSelector);
      await this.page.waitForTimeout(500);

      await this.page.keyboard.type(message, { delay: 5 });
      await this.page.waitForTimeout(1000);
      await this.page.keyboard.press('Enter');
      await this.page.waitForTimeout(4000);
      await this.waitForResponse();
      
      return await this.getLastMessage();
    } catch (error) {
      console.error('Error sending message:', error.message);
      if (error.message.includes('CLAUDE_LIMIT_REACHED')) throw error;
      return null;
    }
  }

  async uploadFile(filePath) {
    try {
      console.log(`Uploading file: ${filePath}`);
      const inputSelector = 'input[type="file"]';
      await this.page.waitForSelector(inputSelector, { timeout: 10000 });
      const inputHandle = await this.page.$(inputSelector);
      
      // Upload the file
      await inputHandle.uploadFile(filePath);
      
      // CRITICAL: Wait for the file to actually appear in the UI
      // Claude shows a "Remove file" or an attachment icon when done
      console.log('Waiting for attachment to appear...');
      await this.page.waitForFunction(() => {
        // Look for common indicators of an attached file in Claude's UI
        const attachments = document.querySelectorAll('[aria-label*="Remove file"], [class*="attachment"], [data-testid*="attachment"]');
        return attachments.length > 0;
      }, { timeout: 20000 });

      await this.page.waitForTimeout(2000);
      console.log('✓ File successfully attached and detected');
    } catch (error) {
      console.error('Error uploading file:', error.message);
      // Fallback: wait a bit longer if the check fails
      await this.page.waitForTimeout(5000);
    }
  }

  async switchModel(modelName, enableAdaptiveThinking = false) {
    try {
      console.log(`Switching model to ${modelName} (Adaptive: ${enableAdaptiveThinking})...`);
      const pickerSelector = "button[aria-label^='Model:'], button[aria-label*='model picker']";
      await this.page.waitForSelector(pickerSelector, { timeout: 10000 });
      await this.page.click(pickerSelector);
      await this.page.waitForTimeout(1000);

      if (enableAdaptiveThinking) {
        await this.page.evaluate(() => {
          const switches = Array.from(document.querySelectorAll('button[role="switch"]'));
          for (const btn of switches) {
            let parent = btn.parentElement;
            // Go up the DOM tree up to 5 levels to see if "Adaptive thinking" is nearby
            let depth = 0;
            while (parent && parent.tagName !== 'BODY' && depth < 5) {
              if (parent.textContent.includes('Adaptive thinking')) {
                if (btn.getAttribute('aria-checked') === 'false') {
                  btn.click();
                }
                return;
              }
              parent = parent.parentElement;
              depth++;
            }
          }
        });
        await this.page.waitForTimeout(1000);
      }

      // Look for the specific model in the dropdown
      const modelSelected = await this.page.evaluate((target) => {
        const items = Array.from(document.querySelectorAll('div[role="menuitemradio"], button[role="menuitemradio"]'));
        const match = items.find(el => el.textContent.toLowerCase().includes(target.toLowerCase()));
        if (match) {
          match.click();
          return true;
        }
        return false;
      }, modelName);

      if (!modelSelected) {
        console.warn(`Could not find model ${modelName} in the picker, keeping current.`);
      } else {
        console.log(`✓ Switched to ${modelName}`);
      }
      await this.page.waitForTimeout(1000);
    } catch (error) {
      console.error('Error switching model:', error.message);
    }
  }

  async generateOutline(topic) {
    console.log('Generating outline...');
    const prompt = `Now, based on the SOP I provided, create a detailed numbered outline for a video script about: "${topic}"\n\nReturn ONLY the outline with numbered facts and brief bullet points for each.`;
    return await this.sendMessage(prompt);
  }

  async generateScript(topic, outline, research) {
    console.log('Generating full script...');
    const researchText = research.sources.length > 0
      ? research.sources.map(s => `Source: ${s.title}\n${s.content}`).join('\n\n---\n\n')
      : 'No external research found. Use your knowledge of the topic.';

    const prompt = `Now write the FULL voiceover script for "${topic}" using this outline and research.\n\nOutline:\n${outline}\n\nResearch:\n${researchText}\n\nWrite the complete script now, starting directly with Fact 1. Make it natural for voiceover reading.`;
    return await this.sendMessage(prompt);
  }
}

export default ClaudeAutomation;
