# Quick Start Guide

Get your script automation running in 5 minutes.

## Step 1: Install (1 min)

```bash
npm install
```

## Step 2: Get Credentials (3 mins)

### Trello
1. Go to https://trello.com/app/keys
2. Copy **API Key** and click **Token** to generate one
3. Open your board, copy the ID from the URL (`https://trello.com/b/YOUR_ID/...`)

### Google
1. Go to https://myaccount.google.com/apppasswords
2. Select Mail + Windows Computer
3. Copy the generated password

## Step 3: Create .env (1 min)

```bash
cp .env.example .env
```

Edit `.env` and paste your credentials:
```
TRELLO_API_KEY=paste_here
TRELLO_API_TOKEN=paste_here
TRELLO_BOARD_ID=paste_here
GOOGLE_EMAIL=your.email@gmail.com
GOOGLE_APP_PASSWORD=paste_here
```

## Step 4: Prepare Trello

In your Trello board, create 2 lists:
1. **To Write** - Add topics here
2. **Completed Scripts** - Scripts go here automatically

## Step 5: Test It

```bash
npm start
```

If it works, you'll see:
- ✓ Fetched topic from Trello
- ✓ Generated outline
- ✓ Generated script
- ✓ Updated Trello card

## Step 6: Set Schedule (Optional)

```bash
npm run schedule
```

Runs at 9am, 12pm, 3pm, 6pm every day.

Or custom times:
```bash
node scheduler.js "08:00,14:00,20:00"
```

## Common Issues

**"Missing Trello credentials"**
- Check your .env file is filled in correctly

**Login fails**
- Make sure you're using an app password, not your regular password
- Disable 2FA or use app passwords: https://myaccount.google.com/apppasswords

**No research found**
- Google may be blocking the scraper - try again in a few minutes

## Next

- Review generated scripts in `/outputs`
- Customize SOPs in `index.js` for your style
- Check `README.md` for advanced setup

You're all set! 🚀
