import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { spawn, execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8472;
const CHANNELS_FILE = path.join(__dirname, 'data', 'channels.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

// Ensure directories exist
if (!fs.existsSync(path.join(__dirname, 'data'))) fs.mkdirSync(path.join(__dirname, 'data'));
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);

// Configure Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
const upload = multer({ storage });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOADS_DIR));

// API: Upload File
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ 
    success: true, 
    filename: req.file.filename,
    originalName: req.file.originalname,
    path: `/uploads/${req.file.filename}`
  });
});

// Helper to get channels
const getChannels = () => {
  try {
    const data = fs.readFileSync(CHANNELS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
};

// Helper to save channels
const saveChannels = (channels) => {
  fs.writeFileSync(CHANNELS_FILE, JSON.stringify(channels, null, 2));
};

// API: Get all channels
app.get('/api/channels', (req, res) => {
  res.json(getChannels());
});

// API: Save/Update a channel
app.post('/api/channels', (req, res) => {
  const channel = req.body;
  let channels = getChannels();
  
  const index = channels.findIndex(c => c.id === channel.id);
  if (index !== -1) {
    channels[index] = channel;
  } else {
    channels.push(channel);
  }
  
  saveChannels(channels);
  res.json({ success: true, channel });
});

// API: Delete a channel
app.delete('/api/channels/:id', (req, res) => {
  let channels = getChannels();
  channels = channels.filter(c => c.id !== req.params.id);
  saveChannels(channels);
  res.json({ success: true });
});

// ============ ENGINE MANAGEMENT ============

let currentLogs = '';
let isGenerating = false;
let engineProcess = null;

// API: Get current engine logs
app.get('/api/logs', (req, res) => {
  res.json({ logs: currentLogs, isGenerating });
});

// API: Stop current generation (force-kill)
app.post('/api/stop', (req, res) => {
  if (engineProcess && engineProcess.pid) {
    const pid = engineProcess.pid;
    console.log(`Force killing process tree ${pid}...`);
    try {
      execSync(`taskkill /F /T /PID ${pid}`, { stdio: 'ignore' });
    } catch (e) {
      // Process may already be dead, that's fine
    }
    isGenerating = false;
    engineProcess = null;
    currentLogs += `\n[SYSTEM] ⛔ Process force-killed by user.\n`;
    res.json({ success: true });
  } else {
    // Even if no process, reset the flag so user can start again
    isGenerating = false;
    engineProcess = null;
    res.json({ success: true, message: 'State reset' });
  }
});

// API: Generate Script (Separated Process)
app.post('/api/generate', (req, res) => {
  const { topic, channelId } = req.body;
  if (isGenerating) return res.status(400).json({ error: 'Another generation is already in progress. Click Stop first.' });

  const channels = getChannels();
  const targetChannel = channels.find(c => c.id === channelId);
  if (!topic || !targetChannel) return res.status(400).json({ error: 'Topic and Channel are required' });

  // Build the SOP file paths for the engine
  const sopFilePaths = (targetChannel.sops || [])
    .map(s => path.join(UPLOADS_DIR, path.basename(s.path)))
    .filter(p => fs.existsSync(p));

  isGenerating = true;
  currentLogs = `[SYSTEM] 🚀 Starting generation for: ${topic}\n`;
  currentLogs += `[SYSTEM] Channel: ${targetChannel.name}\n`;
  currentLogs += `[SYSTEM] SOP files to attach: ${sopFilePaths.length}\n\n`;

  // Spawn the engine as a completely separate process
  engineProcess = spawn('node', [
    'engine.js',
    '--topic=' + topic,
    '--channel=' + channelId
  ], {
    cwd: __dirname,
    env: { ...process.env }
  });

  engineProcess.stdout.on('data', (data) => {
    currentLogs += data.toString();
  });

  engineProcess.stderr.on('data', (data) => {
    currentLogs += `[ERROR] ${data.toString()}`;
  });

  engineProcess.on('close', (code) => {
    isGenerating = false;
    engineProcess = null;
    currentLogs += `\n[SYSTEM] ✅ Process finished with code ${code}\n`;
  });

  engineProcess.on('error', (err) => {
    isGenerating = false;
    engineProcess = null;
    currentLogs += `\n[SYSTEM] ❌ Process error: ${err.message}\n`;
  });

  res.json({ success: true, message: 'Generation started in background' });
});

app.listen(PORT, () => {
  console.log(`Dashboard running at http://localhost:${PORT}`);
});
