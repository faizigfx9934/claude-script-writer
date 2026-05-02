import cron from 'node-cron';
import { spawn } from 'child_process';
import 'dotenv/config';

const DEFAULT_TIMES = ['09:00', '12:00', '15:00', '18:00'];

function parseScheduleTimes(input) {
  if (!input) return DEFAULT_TIMES;

  // Handle "HH:MM,HH:MM" format
  const times = input.split(',').map(t => t.trim());
  return times.filter(t => /^\d{2}:\d{2}$/.test(t));
}

function timeToCron(time) {
  const [hour, minute] = time.split(':');
  return `${minute} ${hour} * * *`;
}

function runScript(channel = 'general') {
  return new Promise((resolve) => {
    const child = spawn('node', ['index.js', channel], {
      stdio: 'inherit'
    });

    child.on('close', (code) => {
      if (code === 0) {
        console.log(`✓ Automation completed successfully`);
      } else {
        console.error(`✗ Automation failed with code ${code}`);
      }
      resolve(code === 0);
    });

    child.on('error', (error) => {
      console.error('Error running automation:', error);
      resolve(false);
    });
  });
}

async function main() {
  const timeInput = process.argv[2];
  const times = parseScheduleTimes(timeInput);

  console.log('Claude Script Writer - Scheduler');
  console.log(`Scheduled times: ${times.join(', ')}\n`);

  const tasks = times.map(time => {
    const cronExpression = timeToCron(time);
    console.log(`Setting up: ${time} (${cronExpression})`);

    return cron.schedule(cronExpression, async () => {
      console.log(`\n[${new Date().toLocaleString()}] Running automation...`);
      await runScript('general');
    });
  });

  console.log('\nScheduler is running. Press Ctrl+C to stop.\n');

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\nShutting down scheduler...');
    tasks.forEach(task => task.stop());
    process.exit(0);
  });
}

main().catch(error => {
  console.error('Scheduler error:', error);
  process.exit(1);
});
