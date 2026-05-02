# Configuration Guide

Advanced settings and customization options for Claude Script Writer.

## Environment Variables (.env)

### Required
- `TRELLO_API_KEY` - From https://trello.com/app/keys
- `TRELLO_API_TOKEN` - Generated from Trello app keys
- `TRELLO_BOARD_ID` - ID from your board URL
- `GOOGLE_EMAIL` - Your Gmail address
- `GOOGLE_APP_PASSWORD` - From Google Account security settings

### Optional
- `HEADLESS` - Run browser in headless mode (default: true)
- `SLOW_MO` - Slow down browser actions in ms (default: 0)
- `DEBUG` - Enable debug logging (default: false)
- `LOG_LEVEL` - Log level: debug, info, warn, error (default: info)
- `CLAUDE_AI_URL` - Claude URL (default: https://claude.ai)

## Channel SOPs

Edit `index.js` to customize scripts for each channel.

### SOP Template

```javascript
channelName: `
# Channel Name Script SOP
- Hook: [description]
- Main Content: [structure]
- Pacing: [speed]
- Tone: [voice]
- CTA: [call to action]
- Length: [duration]
- Format: [structure details]
`,
```

### Example: YouTube Optimization

```javascript
youtube: `
# YouTube Script SOP - Education Channel
- Hook: Start with surprising fact about [topic] (0-5 sec)
- Hook Types: 
  * Contrarian take
  * Data/statistic
  * Personal story
  * Shocking revelation
- Content Structure:
  * Problem statement (why this matters)
  * 3-5 solutions with examples
  * Real-world proof/case study
  * Common mistakes to avoid
- Pacing: Mix 60% fast cuts + 40% detailed explanations
- Engagement Tactics:
  * Ask rhetorical questions
  * Address common misconceptions
  * Pause for emphasis
- CTA Strategy:
  * Subscribe for more [specific topic]
  * Like if you learned something
  * Comment your [question/experience]
  * Check description for [resources/links]
- Length: 10 minutes optimal
- Tone: Friendly, knowledgeable, energetic
- Editing Style: Fast cuts, B-roll, text overlays
`,
```

### Example: LinkedIn Optimization

```javascript
linkedin: `
# LinkedIn Post SOP - Thought Leadership
- Hook: Contrarian opinion or surprising insight
- Opening: 1-2 sentence scroll-stopper
- Content Structure:
  * Problem in industry
  * Unconventional solution
  * Real example/case study
  * Actionable insight
- Tone: Professional, accessible, opinionated
- Data: Include 1-2 stats or concrete numbers
- Hashtags: 3-5 relevant industry hashtags
- CTA: Soft engagement (comment, share, save)
- Length: 150-250 words
- Format: Short paragraphs, line breaks
`,
```

## Research Settings

Modify research gathering in `scripts/googleScraper.js`:

```javascript
// Number of sources to fetch
const SOURCES_LIMIT = 3;

// Search result limit
const SEARCH_LIMIT = 10;

// Content fetch timeout (ms)
const FETCH_TIMEOUT = 10000;

// Content length limit (characters)
const CONTENT_LIMIT = 3000;
```

## Scheduling Options

### Default Schedule
Runs at: 9am, 12pm, 3pm, 6pm

### Custom Schedule
```bash
node scheduler.js "08:00,13:00,18:00"
```

### Cron Format
Schedule uses cron format: `minute hour day month dayOfWeek`

Examples:
- `0 9 * * *` - Daily at 9am
- `0 9 * * 1-5` - Weekdays at 9am
- `30 14 * * 0` - Every Sunday at 2:30pm
- `0 */4 * * *` - Every 4 hours

## Trello Integration

### List Names
Must match exactly (case-sensitive):
- **To Write** - Source list for topics
- **Completed Scripts** - Destination for finished scripts

### Card Structure
Topics should be Trello cards with:
- **Title**: The script topic
- **Description**: Optional brief about what to include
- **Labels**: Optional (archived automatically after completion)

### Custom Workflow
Modify `scripts/orchestrator.js` to:
- Use different list names
- Add more workflow steps
- Save to different locations
- Add custom Trello fields

## Advanced Customization

### Adding a New Channel

1. Add SOP to `CHANNEL_SOPS` in `index.js`:
```javascript
mychannel: `# My Channel SOP...`,
```

2. Add npm script to `package.json`:
```json
"mychannel": "node index.js mychannel"
```

3. Run it:
```bash
npm run mychannel
```

### Modifying the Workflow

Edit `scripts/orchestrator.js` `runWorkflow()` method:

```javascript
async runWorkflow(channel = 'general') {
  // Add custom steps here
  console.log('STEP X: My custom step...');
  const result = await myCustomFunction();
  
  // Modify existing behavior
  // ...
}
```

### Adding Notifications

After workflow completes, send notifications:

```javascript
// Add to orchestrator.js
async notifySlack(message) {
  await axios.post(process.env.SLACK_WEBHOOK_URL, {
    text: message
  });
}

async notifyEmail(subject, body) {
  // Use nodemailer or AWS SES
}
```

### Custom Research Processing

Enhance research quality in `googleScraper.js`:

```javascript
async gatherResearch(topic, numberOfSources = 3) {
  const results = await this.searchGoogle(topic, numberOfSources);
  
  // Add custom filtering
  const filtered = results.filter(r => 
    r.url.includes('reputable-domain.com')
  );
  
  // Add custom extraction
  const enhanced = filtered.map(r => ({
    ...r,
    author: extractAuthor(r.content),
    publishDate: extractDate(r.content)
  }));
  
  return enhanced;
}
```

## Troubleshooting Configuration

### Scripts not generating good quality

1. Review your SOPs - be more specific
2. Add more research sources
3. Improve search queries
4. Test manually with Claude first

### Automation running slowly

1. Increase `HEADLESS` efficiency
2. Reduce research sources
3. Optimize your SOP length
4. Check internet speed

### Trello updates failing

1. Verify list names match exactly
2. Check API credentials
3. Ensure card exists before moving
4. Add error handling in orchestrator.js

### Research not finding good sources

1. Try different search terms
2. Check if Google is blocking requests
3. Use VPN if needed
4. Add custom domain filters

## Performance Tips

- Run scheduling on a server (not your laptop)
- Batch multiple runs with custom times
- Monitor logs for errors
- Use headless browser (faster)
- Limit research sources for speed
- Cache research locally (optional enhancement)

## Security Best Practices

1. Never commit `.env` file
2. Use app passwords, not main password
3. Rotate Trello tokens monthly
4. Limit browser to specific domains
5. Don't share board access unnecessarily
6. Monitor automation logs for issues

## Advanced: Hosting

### AWS Lambda
- Runs on schedule without laptop
- Add to codebase: `serverless.yml`
- Deploy with `serverless deploy`

### Heroku
- Free tier available
- Add `Procfile` with dyno type
- Deploy with `git push heroku main`

### DigitalOcean
- Start droplet with Node.js
- Set up cron with system crontab
- SSH to restart as needed

See README.md for more hosting options.
