import 'dotenv/config';
import Orchestrator from './scripts/orchestrator.js';

// Define your SOPs for each channel
const CHANNEL_SOPS = {
  youtube: `
# YouTube Script SOP
- Hook: Start with an engaging question or surprising fact (0-5 seconds)
- Hook-to-Body Transition: Bridge from hook to main topic
- Main Content: 3-5 key points with examples and evidence
- Pacing: Mix of fast cuts and detailed explanations
- Engagement: Ask questions, address common misconceptions
- Call-to-Action: Clear ask (like, subscribe, comment)
- Length: 8-12 minutes of content
- Tone: Conversational, enthusiastic, authentic
- Structure: Problem → Solution → Proof → CTA
`,

  tiktok: `
# TikTok Script SOP
- Hook: Immediate attention-grab (first 1-3 seconds is critical)
- Hook Type: Question, shocking fact, or visual hook
- Main Point: ONE core message/tip
- Format: Text overlay + voiceover + B-roll
- Pacing: Fast, energetic, trendy
- Editing: Quick cuts (0.5-2 second clips)
- Music: Trending audio that matches mood
- CTA: Simple (follow, like, comment, share)
- Length: 15-60 seconds
- Tone: Snappy, fun, relatable, trend-aware
- Structure: Hook → Value → Proof → CTA
`,

  instagram: `
# Instagram Reel Script SOP
- Hook: Visual + text hook (first 1 second)
- Format: Aesthetic + Educational
- Main Content: 2-3 actionable tips or entertaining moments
- Pacing: Medium (between TikTok and YouTube)
- Transitions: Smooth, trendy transitions
- Text Overlay: Bold, readable text for key points
- Color Palette: Consistent with brand
- CTA: Soft CTA (save, share, follow)
- Length: 15-90 seconds
- Tone: Polished, inspirational, professional yet relatable
- Structure: Hook → Story/Tips → Visual Proof → CTA
`,

  podcast: `
# Podcast Script SOP
- Opening: Host intro, episode theme, what listeners will learn
- Hook Story: Personal anecdote or compelling opening
- Main Content: 3-5 deep-dive segments with examples
- Guest/Expert Info: Relevant credentials and context
- Storytelling: Real-world examples and case studies
- Pacing: Natural conversation flow with pauses
- Tangents: Strategic digressions for engagement
- Segments: Mix of education, entertainment, inspiration
- CTA: Episode takeaway, next episode preview, social/email signup
- Length: 30-60+ minutes
- Tone: Conversational, authentic, intimate
- Structure: Hook → Theme → Content Segments → Takeaway → CTA
`,

  linkedin: `
# LinkedIn Post Script SOP
- Hook: Professional insight or contrarian take
- Opening: 1-2 sentences that stop the scroll
- Body: 3-5 key insights with business value
- Structure: Problem → Context → Solution → Insight
- Tone: Professional, thought-leadership focused
- Call-to-Action: Soft CTA (comment your thoughts, share)
- Hashtags: 3-5 relevant hashtags
- Length: 150-300 words
- Format: Paragraph breaks for readability
- Value: Career development, industry insights, actionable advice
- Structure: Hook → Insight → Real Example → Takeaway → CTA
`,

  general: `
# TV Show / Movie Facts Script SOP
- Format: Voiceover-style, no direct address to camera
- Tone: Conversational, engaging, slightly dramatic — like a documentary narrator
- Hook: Open with the most surprising or shocking fact to grab attention immediately
- Structure: Present each fact as its own numbered segment (Fact 1, Fact 2, etc.)
- Each fact must:
  * Have a punchy one-line intro sentence
  * Be explained in 3-5 sentences with specific detail (names, dates, quotes, behind-the-scenes info)
  * Flow naturally into the next fact with a transition line
- Facts should feel like insider knowledge the viewer didn't know
- Use past tense for historical events, present tense for ongoing legacy
- Avoid filler phrases like "In this video" or "Don't forget to like"
- End the last fact with a satisfying wrap-up line about the show's legacy
- Length: Enough content to fill 8-12 minutes of voiceover (roughly 1200-1800 words)
- No intro or outro — start directly with Fact 1
- Keep sentences short and punchy for easy voiceover delivery
`
};

async function main() {
  try {
    // Validate environment variables
    if (!process.env.TRELLO_API_KEY || !process.env.TRELLO_API_TOKEN || !process.env.TRELLO_BOARD_ID) {
      throw new Error('Missing Trello credentials. Please fill in .env file.');
    }

    if (!process.env.GOOGLE_EMAIL || !process.env.GOOGLE_APP_PASSWORD) {
      throw new Error('Missing Google credentials. Please fill in .env file.');
    }

    const config = {
      trelloKey: process.env.TRELLO_API_KEY,
      trelloToken: process.env.TRELLO_API_TOKEN,
      trelloBoardId: process.env.TRELLO_BOARD_ID,
      googleEmail: process.env.GOOGLE_EMAIL,
      googlePassword: process.env.GOOGLE_APP_PASSWORD,
      sops: CHANNEL_SOPS
    };

    const channelArg = process.argv[2] || 'general';
    const topicArg = process.argv.find(arg => arg.startsWith('--topic='))?.split('=')[1];
    const channelIdArg = process.argv.find(arg => arg.startsWith('--channel='))?.split('=')[1];

    const orchestrator = new Orchestrator(config);
    await orchestrator.initialize();

    let success = false;
    if (topicArg && channelIdArg) {
      console.log(`Starting direct generation for Topic: ${topicArg} | Channel: ${channelIdArg}`);
      // For direct generation, we need to pass the SOP from the data/channels.json if it exists
      // However, the orchestrator handles the SOP lookup from config.sops.
      // We'll trust the orchestrator or the dashboard to have passed the SOP.
      const result = await orchestrator.runDirectWorkflow(topicArg, channelIdArg);
      success = !!result;
    } else {
      console.log(`Starting Trello workflow for channel: ${channelArg}`);
      success = await orchestrator.runWorkflow(channelArg);
    }

    process.exit(success ? 0 : 1);
  } catch (error) {
    console.error('Fatal error:', error.message);
    process.exit(1);
  }
}

main();
