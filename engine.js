/**
 * engine.js — Standalone Generation Engine (v2)
 * 
 * Strict step-by-step pipeline:
 *   Step 1: Research (MANDATORY — blocks until done)
 *   Step 2: Launch browser & login to Claude
 *   Step 3: Select Sonnet model
 *   Step 4: Attach SOP files + send one-shot prompt → get Outline
 *   Step 5: Validate outline (re-request if Claude asked questions)
 *   Step 6: Switch to Haiku model
 *   Step 7: Paste research + outline → get full Script
 *   Step 8: Save outputs
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleScraper } from './scripts/googleScraper.js';
import { ClaudeAutomation } from './scripts/claudeAutomation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CHANNELS_FILE = path.join(__dirname, 'data', 'channels.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const OUTPUTS_DIR = path.join(__dirname, 'outputs');

// Parse CLI args
const topicArg = process.argv.find(a => a.startsWith('--topic='))?.split('=').slice(1).join('=');
const channelArg = process.argv.find(a => a.startsWith('--channel='))?.split('=').slice(1).join('=');

if (!topicArg || !channelArg) {
  console.error('Usage: node engine.js --topic="My Topic" --channel=channel_id');
  process.exit(1);
}

// ============ HELPERS ============

function getChannel(channelId) {
  try {
    const data = JSON.parse(fs.readFileSync(CHANNELS_FILE, 'utf8'));
    return data.find(c => c.id === channelId);
  } catch (e) {
    return null;
  }
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function saveOutput(filename, content) {
  ensureDir(OUTPUTS_DIR);
  const filepath = path.join(OUTPUTS_DIR, filename);
  fs.writeFileSync(filepath, content, 'utf-8');
  console.log(`  ✓ Saved: ${filepath}`);
  return filepath;
}

/**
 * Analyze Claude's response to determine if it's actually useful content
 * or if Claude asked questions / gave a short acknowledgment.
 */
function analyzeResponse(response) {
  if (!response || response.trim().length === 0) {
    return { type: 'empty', usable: false, issue: 'empty_response' };
  }

  const trimmed = response.trim();
  const lower = trimmed.toLowerCase();
  const wordCount = trimmed.split(/\s+/).length;

  // If Claude asks for clarification
  if (lower.includes('would you like me to') || lower.includes('do you want me to') || (trimmed.match(/\?/g) || []).length > 2 && wordCount < 150) {
    return { type: 'questions', usable: false, issue: 'asked_questions' };
  }

  // If it's a short acknowledgment
  if (wordCount < 50 && (lower.includes('understand') || lower.includes('ready') || lower.includes('will do') || lower.includes('here is the'))) {
    return { type: 'acknowledgment', usable: false, issue: 'only_acknowledged' };
  }

  // If it has numbered items, it's likely an outline or script
  const numberedItems = (trimmed.match(/^\d+[\.\)\-]/gm) || []).length;
  if (numberedItems >= 3) {
    return { type: 'structured_content', usable: true };
  }

  // If it's long enough, it's probably real content
  if (wordCount > 100) {
    return { type: 'content', usable: true };
  }

  return { type: 'unclear', usable: false, issue: 'too_short_or_unformatted' };
}


// ============ MAIN PIPELINE ============

async function run() {
  const channel = getChannel(channelArg);
  if (!channel) {
    console.error(`Channel "${channelArg}" not found in channels.json`);
    process.exit(1);
  }

  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║     CLAUDE SCRIPT WRITER ENGINE v2               ║');
  console.log('╚══════════════════════════════════════════════════╝');
  console.log(`  Topic:   ${topicArg}`);
  console.log(`  Channel: ${channel.name} (${channel.id})`);

  // Resolve SOP file paths
  const sopFiles = (channel.sops || [])
    .map(s => path.join(UPLOADS_DIR, path.basename(s.path)))
    .filter(p => {
      const exists = fs.existsSync(p);
      if (!exists) console.warn(`  ⚠ SOP file not found: ${p}`);
      return exists;
    });

  const sopText = channel.sop || '';
  console.log(`  SOP Text: ${sopText ? sopText.length + ' chars' : 'None'}`);
  console.log(`  SOP Files: ${sopFiles.length}`);
  sopFiles.forEach(f => console.log(`    📎 ${path.basename(f)}`));
  console.log('');


  // ╔══════════════════════════════════════╗
  // ║  STEP 1: RESEARCH (MANDATORY)        ║
  // ╚══════════════════════════════════════╝
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  STEP 1: GATHERING RESEARCH (MANDATORY)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('[PIPELINE_UPDATE] {"step": 1, "status": "active"}');

  const scraper = new GoogleScraper();
  let research = { sources: [] };

  // Run multiple search queries for better coverage
  const searchQueries = [
    `${topicArg} behind the scenes facts`,
    `${topicArg} secrets trivia`,
    `${topicArg} production history cast`
  ];

  for (const query of searchQueries) {
    try {
      console.log(`  🔍 Searching: "${query}"`);
      const result = await scraper.gatherResearch(query, 3);
      if (result.sources.length > 0) {
        research.sources.push(...result.sources);
        console.log(`    ✓ Got ${result.sources.length} sources from this query`);
      }
    } catch (e) {
      console.warn(`    ⚠ Search failed for "${query}": ${e.message}`);
    }
  }

  // Deduplicate by URL
  const seen = new Set();
  research.sources = research.sources.filter(s => {
    if (seen.has(s.url)) return false;
    seen.add(s.url);
    return true;
  });

  console.log(`\n  📊 RESEARCH SUMMARY: ${research.sources.length} unique sources collected`);
  research.sources.forEach((s, i) => {
    console.log(`    ${i+1}. ${s.title} (${s.content.length} chars)`);
  });

  if (research.sources.length === 0) {
    console.warn('\n  ⚠⚠⚠ WARNING: No research found! Script quality may suffer.');
    console.warn('  The pipeline will continue, but Claude will rely on its own knowledge.');
  }

  // Build the research text block for later use
  const researchTextBlock = research.sources.length > 0
    ? research.sources.map((s, i) => 
        `── SOURCE ${i+1}: ${s.title} ──\nURL: ${s.url}\n${s.content}`
      ).join('\n\n')
    : 'No external research was found. Use your built-in knowledge and the SOPs to write the best script possible.';

  console.log(`\n  ✅ STEP 1 COMPLETE — Research ready (${researchTextBlock.length} chars)\n`);


  // Gather accounts from browser_profiles directory
  const profilesDir = path.join(process.cwd(), 'browser_profiles');
  let profiles = [];
  
  if (fs.existsSync(profilesDir)) {
    profiles = fs.readdirSync(profilesDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);
  }

  if (profiles.length === 0) {
    throw new Error('No browser profiles found! Please run `node setup_accounts.js` first to add accounts.');
  }

  let generationSuccess = false;
  let lastError = null;

  for (let accIndex = 0; accIndex < profiles.length; accIndex++) {
    const profileName = profiles[accIndex];
    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`  ▶ USING PROFILE ${accIndex + 1}/${profiles.length}: ${profileName}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

    let claude = null;

    try {
      // ╔══════════════════════════════════════╗
      // ║  STEP 2: LAUNCH BROWSER & LOGIN      ║
      // ╚══════════════════════════════════════╝
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('  STEP 2: LAUNCHING BROWSER & LOGGING IN');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('[PIPELINE_UPDATE] {"step": 1, "status": "completed"}');
      console.log('[PIPELINE_UPDATE] {"step": 2, "status": "active"}');

      claude = new ClaudeAutomation(profileName);
      await claude.launch();

      const loginSuccess = await claude.loginWithGoogle();
      if (!loginSuccess) {
        throw new Error(`Failed to verify login for profile: ${profileName}. You may need to run setup_accounts.js again.`);
      }
      console.log('  ✅ STEP 2 COMPLETE — Logged into Claude.ai\n');


  // ╔══════════════════════════════════════╗
  // ║  STEP 3: SELECT SONNET MODEL         ║
  // ╚══════════════════════════════════════╝
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  STEP 3: SELECTING SONNET (WITH ADAPTIVE THINKING)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  // Enable Adaptive Thinking to force Claude to do deep internet research
  await claude.switchModel('Sonnet', true);
  console.log('  ✅ STEP 3 COMPLETE\n');


  // ╔══════════════════════════════════════╗
  // ║  STEP 4: ATTACH SOPs + GET OUTLINE   ║
  // ╚══════════════════════════════════════╝
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  STEP 4: ATTACHING SOPs & REQUESTING OUTLINE');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('[PIPELINE_UPDATE] {"step": 2, "status": "completed"}');
  console.log('[PIPELINE_UPDATE] {"step": 3, "status": "active"}');

  // 4a. Attach SOP files
  if (sopFiles.length > 0) {
    for (const filePath of sopFiles) {
      console.log(`  📎 Uploading: ${path.basename(filePath)}...`);
      await claude.uploadFile(filePath);
    }
    console.log(`  ✓ ${sopFiles.length} file(s) attached to chat`);
  }

  // 4b. Build and send the one-shot prompt
  let prompt = `You are an expert Documentary & Script Writer.\n\n`;

  if (sopFiles.length > 0) {
    prompt += `CRITICAL: I have attached ${sopFiles.length} SOP document(s) to this message. You MUST open and read every single detail in those files before writing anything. They contain the non-negotiable rules for how this script must be structured and written.\n\n`;
  } else if (sopText) {
    // Only inject text-based SOP if no files were attached, to prevent unprofessional duplication
    prompt += `TEXT-BASED SOP:\n${sopText}\n\n`;
  }

  prompt += `YOUR TASK:
Generate a highly detailed outline for a video script about: "${topicArg}"

IMPORTANT RESEARCH REQUIREMENT:
Before writing the outline, use your internet search tools to gather deep, fascinating facts, trivia, and hidden details about this topic. Do not just rely on your internal knowledge. Dig deep for the most engaging content.

SOP ALIGNMENT (CRITICAL):
- Your outline MUST perfectly match the format, structure, and tone defined in the attached SOP(s).
- If the SOP demands a specific structure (e.g., a countdown from 15 to 1, a chronological narrative, or a top 10 list), you MUST follow it exactly.
- Each main section in the outline should have a catchy title and several detailed bullet points based on your research.
- Do NOT say "I understand" or ask any questions. Start your response directly with the outline content.

Begin the deep research and write the outline now.`;

  console.log('  📤 Sending one-shot prompt (SOPs + topic)...');
  let outline = await claude.pasteMessage(prompt);

  // 4c. Analyze Claude's response
  const outlineAnalysis = analyzeResponse(outline);
  console.log(`  📋 Response analysis: type=${outlineAnalysis.type}, usable=${outlineAnalysis.usable}`);

  if (!outlineAnalysis.usable) {
    console.log(`  ⚠ Claude didn't produce an outline (Issue: ${outlineAnalysis.issue}). Negotiating retry...`);
    
    let retryPrompt = '';
    if (outlineAnalysis.issue === 'asked_questions') {
      retryPrompt = 'I cannot answer questions right now. Please proceed and generate the best outline you can using ONLY the information provided in the SOPs and your research. Start directly with the outline content.';
    } else if (outlineAnalysis.issue === 'only_acknowledged') {
      retryPrompt = 'Thank you for understanding. Now, please execute the task and provide the FULL outline exactly as requested.';
    } else {
      retryPrompt = 'The response provided does not look like the full detailed outline requested. Please rewrite it, ensuring it strictly follows the SOP formatting rules and provides the complete content.';
    }

    outline = await claude.sendMessage(retryPrompt);
    
    const retry = analyzeResponse(outline);
    if (!retry.usable) {
      throw new Error(`Claude repeatedly failed to generate a usable outline (Issue: ${retry.issue}). Aborting to save credits.`);
    }
  }

  if (!outline) {
    throw new Error('Failed to generate outline — Claude returned nothing. Aborting.');
  }

  const safeName = topicArg.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  saveOutput(`${safeName}_outline.md`, outline);
  console.log(`  ✅ STEP 4 COMPLETE — Outline generated (${outline.length} chars)\n`);


  // ╔══════════════════════════════════════╗
  // ║  STEP 5: SWITCH TO HAIKU             ║
  // ╚══════════════════════════════════════╝
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  STEP 5: SWITCHING TO HAIKU FOR SCRIPT WRITING');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('[PIPELINE_UPDATE] {"step": 3, "status": "completed"}');
  console.log('[PIPELINE_UPDATE] {"step": 4, "status": "active"}');
  await claude.switchModel('Haiku');
  console.log('  ✅ STEP 5 COMPLETE\n');


  // ╔══════════════════════════════════════╗
  // ║  STEP 6: PASTE RESEARCH → FULL SCRIPT║
  // ╚══════════════════════════════════════╝
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  STEP 6: SENDING RESEARCH & WRITING FULL SCRIPT');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const scriptPrompt = `Now write the FULL voiceover script for "${topicArg}".

You already have:
1. The SOPs I provided earlier (follow them strictly).
2. The outline you just generated (use it as your structure).

Below is the RESEARCH I gathered from the internet. Use these facts, quotes, dates, and details to make the script accurate and detailed:

═══════ RESEARCH DATA ═══════
${researchTextBlock}
═══════ END OF RESEARCH ═══════

STRICT RULES:
- Write the COMPLETE script in one go.
- Start directly with the script content. No introductory preamble, no greetings.
- Follow the SOPs perfectly for tone, section structure, intros, CTAs, and formatting.
- Use the research data above to inject deep facts — do NOT make up information.
- The structure and flow MUST be exactly what the SOP dictates.
- Do NOT ask any questions. Just write.
- Make it highly engaging and natural for voiceover reading.`;

  console.log(`  📤 Sending research (${researchTextBlock.length} chars) + script request...`);
  let script = await claude.pasteMessage(scriptPrompt);

  // Analyze the script response
  const scriptAnalysis = analyzeResponse(script);
  console.log(`  📋 Response analysis: type=${scriptAnalysis.type}, usable=${scriptAnalysis.usable}`);

  if (!scriptAnalysis.usable) {
    console.log(`  ⚠ Claude didn't produce a script (Issue: ${scriptAnalysis.issue}). Negotiating retry...`);
    
    let retryPrompt = '';
    if (scriptAnalysis.issue === 'asked_questions') {
      retryPrompt = 'I cannot answer questions right now. Please use the research and outline provided to write the full script to the best of your ability. Start directly with the script content.';
    } else if (scriptAnalysis.issue === 'only_acknowledged') {
      retryPrompt = 'Thank you for understanding. Please execute the task now and write the FULL script.';
    } else {
      retryPrompt = 'The response provided does not look like the complete script. Please rewrite it from start to finish, ensuring it covers the entire outline and follows the SOP perfectly.';
    }

    script = await claude.sendMessage(retryPrompt);
    
    const retry = analyzeResponse(script);
    if (!retry.usable) {
      throw new Error(`Claude repeatedly failed to generate a usable script (Issue: ${retry.issue}). Aborting to save credits.`);
    }
  }

  if (!script) {
    throw new Error('Failed to generate script — Claude returned nothing. Aborting.');
  }

  saveOutput(`${safeName}_script.md`, script);
  console.log(`  ✅ STEP 6 COMPLETE — Script generated (${script.length} chars)\n`);


      // ╔══════════════════════════════════════╗
      // ║  DONE                                ║
      // ╚══════════════════════════════════════╝
      console.log('[PIPELINE_UPDATE] {"step": 4, "status": "completed"}');
      console.log('╔══════════════════════════════════════════════════╗');
      console.log('║     ✅ GENERATION COMPLETE                       ║');
      console.log('╚══════════════════════════════════════════════════╝');
      console.log(`  Outline: outputs/${safeName}_outline.md`);
      console.log(`  Script:  outputs/${safeName}_script.md`);
      console.log(`  Research sources used: ${research.sources.length}`);

      await claude.close();
      generationSuccess = true;
      break; // It succeeded, break the account loop

    } catch (err) {
      if (claude) {
        await claude.close().catch(() => {});
      }
      lastError = err;

      if (err.message.includes('CLAUDE_LIMIT_REACHED')) {
        console.warn(`\n  ⚠ Profile ${profileName} hit a message limit!`);
        if (accIndex < profiles.length - 1) {
          console.log(`  Switching to the next account...\n`);
          // Resets the pipeline steps for the new attempt
          console.log('[PIPELINE_UPDATE] {"step": 2, "status": "active"}');
          console.log('[PIPELINE_UPDATE] {"step": 3, "status": "pending"}');
          console.log('[PIPELINE_UPDATE] {"step": 4, "status": "pending"}');
        } else {
          console.error(`\n  ❌ All ${profiles.length} Google accounts have reached their Claude limits.`);
          break; // Stop completely
        }
      } else {
        // Unknown error, throw it so it stops completely
        throw err;
      }
    }
  } // end account loop

  if (!generationSuccess) {
    throw lastError || new Error('Generation failed across all accounts.');
  }
}

run().then(() => {
  process.exit(0);
}).catch((err) => {
  console.error(`\n  ❌ FATAL ERROR: ${err.message}`);
  console.error(err.stack);
  console.log('[PIPELINE_UPDATE] {"error": true}');
  process.exit(1);
});
