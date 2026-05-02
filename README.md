# Claude Script Writer Automation

Automated workflow for generating scripts using Claude AI, Google research, and Trello integration. Perfect for content creators managing multiple channels (YouTube, TikTok, Instagram, LinkedIn, Podcasts).

## 🎯 How It Works

1. **Fetch Topic** - Pulls the first card from your Trello "To Write" list
2. **Research** - Scrapes Google for relevant sources and information
3. **Login to Claude** - Automatically logs into Claude.ai via Google SSO
4. **Generate Outline** - Creates a detailed outline based on channel-specific SOPs
5. **Generate Script** - Uses research + outline to write the full script
6. **Update Trello** - Moves card to "Completed Scripts" and adds the script to the card

## 📋 Prerequisites

- Node.js 18+
- Google account with App Passwords enabled
- Trello account with API access
- A Trello board with "To Write" and "Completed Scripts" lists

## 🔧 Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Get Trello Credentials

1. Go to https://trello.com/app/keys
2. Copy your **API Key**
3. Click **Token** link, generate a token, and copy it
4. Get your **Board ID**: Open your board in Trello, the URL looks like `https://trello.com/b/BOARD_ID/board-name`

### 3. Set Up Google App Password

1. Go to https://myaccount.google.com/apppasswords
2. Select **Mail** and **Windows Computer**
3. Generate the password and copy it

### 4. Create .env File

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env`:

```env
TRELLO_API_KEY=your_api_key_here
TRELLO_API_TOKEN=your_token_here
TRELLO_BOARD_ID=your_board_id_here
GOOGLE_EMAIL=your.email@gmail.com
GOOGLE_APP_PASSWORD=your_app_password_here
HEADLESS=true
DEBUG=false
```

### 5. Set Up Trello Board

Create two lists in your Trello board:
- **To Write** - Where you add topics to script
- **Completed Scripts** - Where finished scripts are archived

## 🚀 Usage

### Run Once

```bash
npm start
```

### Run for Specific Channel

```bash
node index.js youtube
node index.js tiktok
node index.js instagram
node index.js podcast
node index.js linkedin
```

### Run on Schedule

Default schedule: 9am, 12pm, 3pm, 6pm

```bash
npm run schedule
```

Custom times (24-hour format):

```bash
node scheduler.js "08:00,13:00,17:00"
```

## 📝 Customizing SOPs

Edit the `CHANNEL_SOPS` object in `index.js` to customize scripts for your brand:

```javascript
const CHANNEL_SOPS = {
  youtube: `
# Your YouTube Guidelines
- Hook: First 5 seconds
- Pacing: Fast cuts
- CTA: Subscribe
  `,
  // ... more channels
};
```

## 📁 Output

Scripts are saved to `/outputs` folder with:
- `{card-id}_outline.md` - Generated outline
- `{card-id}_script.md` - Full script

## 🐛 Troubleshooting

### Login Fails
- Verify Google credentials are correct
- Check that 2FA is disabled or you're using an app password
- Ensure Claude.ai loads correctly in a browser

### Trello Errors
- Double-check API key and token
- Verify board ID is correct
- Ensure lists are named exactly "To Write" and "Completed Scripts"

### Research Not Appearing
- Google may block scraping from this IP
- Try with fewer results or different search terms
- Consider using a VPN if requests are blocked

### Script Quality Issues
- Review and improve your SOPs for better results
- Provide more specific research context
- Use the Claude.ai web app to manually refine scripts

## 🔐 Security Notes

- Never commit `.env` file (it's in `.gitignore`)
- Keep app passwords secure
- Rotate tokens regularly
- Don't share your Trello board ID publicly

## 📦 Project Structure

```
.
├── index.js                 # Main entry point
├── scheduler.js             # Cron scheduler
├── scripts/
│   ├── trelloApi.js        # Trello integration
│   ├── googleScraper.js    # Google search & scraping
│   ├── claudeAutomation.js # Claude.ai automation via Puppeteer
│   └── orchestrator.js     # Workflow orchestration
├── outputs/                # Generated scripts (auto-created)
├── .env                    # Your credentials (not in git)
├── .env.example            # Template for credentials
├── .gitignore              # Ignores .env and node_modules
├── package.json            # Dependencies
└── README.md               # This file
```

## 🎓 How to Improve Results

### Better Research
- Refine search queries in `googleScraper.js`
- Add more sources (increase `resultsLimit`)
- Add preprocessing to clean research content

### Better Scripts
- Refine your SOPs based on what works
- Test different prompts with Claude directly
- Add examples to your SOPs
- Split SOPs by topic/audience

### Faster Workflow
- Run on a server (AWS, Heroku, DigitalOcean)
- Use cron jobs for scheduling
- Monitor via Discord/Slack notifications
- Build a UI dashboard to manage cards

## 📞 Support

For issues with:
- **Claude**: https://claude.ai/chat
- **Trello API**: https://developer.trello.com/
- **Puppeteer**: https://pptr.dev/

## 📄 License

MIT - Feel free to use and modify!

## 🚀 Next Steps

1. Fill in your `.env` file
2. Test with `npm start`
3. If working, set up the schedule: `npm run schedule`
4. Add topics to your Trello "To Write" list
5. Sit back and watch scripts get generated!

Happy scripting! 🎬
