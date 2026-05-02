import 'dotenv/config';
import axios from 'axios';

const checks = [];

function addCheck(name, result, details = '') {
  checks.push({ name, result, details });
  const icon = result ? '✓' : '✗';
  const detail = details ? ` - ${details}` : '';
  console.log(`${icon} ${name}${detail}`);
}

async function validateSetup() {
  console.log('\n🔍 Validating Claude Script Writer Setup\n');

  // Check environment variables
  console.log('📋 Environment Variables:');
  addCheck(
    'TRELLO_API_KEY',
    !!process.env.TRELLO_API_KEY,
    process.env.TRELLO_API_KEY ? '(found)' : '(missing)'
  );
  addCheck(
    'TRELLO_API_TOKEN',
    !!process.env.TRELLO_API_TOKEN,
    process.env.TRELLO_API_TOKEN ? '(found)' : '(missing)'
  );
  addCheck(
    'TRELLO_BOARD_ID',
    !!process.env.TRELLO_BOARD_ID,
    process.env.TRELLO_BOARD_ID ? '(found)' : '(missing)'
  );
  addCheck(
    'GOOGLE_EMAIL',
    !!process.env.GOOGLE_EMAIL,
    process.env.GOOGLE_EMAIL ? '(found)' : '(missing)'
  );
  addCheck(
    'GOOGLE_APP_PASSWORD',
    !!process.env.GOOGLE_APP_PASSWORD,
    process.env.GOOGLE_APP_PASSWORD ? '(found)' : '(missing)'
  );

  // Check Trello connectivity
  console.log('\n🔗 Trello Connection:');
  try {
    const response = await axios.get('https://api.trello.com/1/members/me', {
      params: {
        key: process.env.TRELLO_API_KEY,
        token: process.env.TRELLO_API_TOKEN
      },
      timeout: 5000
    });
    addCheck('Trello API Auth', true, `User: ${response.data.fullName}`);
  } catch (error) {
    addCheck('Trello API Auth', false, error.response?.status || error.message);
  }

  // Check board access
  if (process.env.TRELLO_BOARD_ID) {
    try {
      const response = await axios.get(
        `https://api.trello.com/1/boards/${process.env.TRELLO_BOARD_ID}`,
        {
          params: {
            key: process.env.TRELLO_API_KEY,
            token: process.env.TRELLO_API_TOKEN
          },
          timeout: 5000
        }
      );
      addCheck('Board Access', true, response.data.name);

      // Check for required lists
      const listsResponse = await axios.get(
        `https://api.trello.com/1/boards/${process.env.TRELLO_BOARD_ID}/lists`,
        {
          params: {
            key: process.env.TRELLO_API_KEY,
            token: process.env.TRELLO_API_TOKEN
          },
          timeout: 5000
        }
      );

      const lists = listsResponse.data.map(l => l.name);
      const hasToWrite = lists.includes('✍ Script Writing');
      const hasCompleted = lists.includes('✍ Script Done');

      addCheck('Script Writing List', hasToWrite, hasToWrite ? '(found)' : '(missing)');
      addCheck('Script Done List', hasCompleted, hasCompleted ? '(found)' : '(missing)');
    } catch (error) {
      addCheck('Board Access', false, error.response?.status || error.message);
    }
  }

  // Check internet connectivity
  console.log('\n🌐 Internet Connectivity:');
  try {
    await axios.get('https://www.google.com', { timeout: 5000 });
    addCheck('Google Search', true);
  } catch {
    addCheck('Google Search', false, 'Cannot reach Google');
  }

  try {
    await axios.get('https://claude.ai', { timeout: 5000 });
    addCheck('Claude.ai Access', true);
  } catch {
    addCheck('Claude.ai Access', false, 'Cannot reach Claude.ai');
  }

  // Summary
  console.log('\n📊 Summary:');
  const passed = checks.filter(c => c.result).length;
  const total = checks.length;
  console.log(`Passed: ${passed}/${total}\n`);

  if (passed === total) {
    console.log('✅ All checks passed! You\'re ready to run: npm start\n');
    return true;
  } else {
    console.log('⚠️  Some checks failed. Review the errors above.\n');
    console.log('Need help? Check QUICKSTART.md or README.md\n');
    return false;
  }
}

validateSetup().then(success => {
  process.exit(success ? 0 : 1);
});
