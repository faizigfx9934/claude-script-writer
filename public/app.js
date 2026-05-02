document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const channelGrid = document.getElementById('channel-grid');
  const addChannelBtn = document.getElementById('add-channel-btn');
  const dashboardOverlay = document.getElementById('dashboard-overlay');
  const closeDashboard = document.getElementById('close-dashboard');
  
  const composerView = document.getElementById('view-active-jobs');
  const dashboardView = document.getElementById('view-dashboard');
  const generateForm = document.getElementById('generate-form');
  const generateBtn = document.getElementById('generate-btn');
  const statusContainer = document.getElementById('status-container');
  const resultContainer = document.getElementById('result-container');
  const steps = document.querySelectorAll('.step');
  
  let channels = [];
  let activeChannelId = null;

  // --- NAVIGATION ---
  document.getElementById('nav-dashboard').addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    e.target.classList.add('active');
    dashboardView.classList.remove('hidden');
    composerView.classList.add('hidden');
  });

  document.getElementById('nav-active-jobs').addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    e.target.classList.add('active');
    dashboardView.classList.add('hidden');
    composerView.classList.remove('hidden');
  });

  // --- CHANNEL MANAGEMENT ---

  const fetchChannels = async () => {
    try {
      const res = await fetch('/api/channels');
      channels = await res.json();
      renderChannels();
    } catch (e) {
      console.error('Error fetching channels:', e);
    }
  };

  const renderChannels = () => {
    channelGrid.innerHTML = '';
    channels.forEach(channel => {
      const card = document.createElement('div');
      card.className = 'card channel-card';
      card.innerHTML = `
        <div class="channel-header">
          <span class="channel-icon">${channel.icon || '🎬'}</span>
          <h3>${channel.name}</h3>
        </div>
        <p>${channel.description || 'No description provided.'}</p>
        <div class="channel-stats">
          <div class="stat-tag">Topics: ${(channel.topics || []).length}</div>
          <div class="stat-tag">Files: ${(channel.files || []).length}</div>
        </div>
      `;
      card.addEventListener('click', () => openDashboard(channel.id));
      channelGrid.appendChild(card);
    });
  };

  const openDashboard = (id) => {
    const channel = channels.find(c => c.id === id);
    if (!channel) return;

    activeChannelId = id;
    
    // Reset tabs
    document.querySelectorAll('.dash-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.dash-tab-content').forEach(c => c.classList.remove('active'));
    document.querySelector('[data-dash-tab="dash-sop"]').classList.add('active');
    document.getElementById('dash-sop').classList.add('active');

    // Fill basic info
    document.getElementById('dash-channel-name').textContent = channel.name;
    document.getElementById('dash-icon').textContent = channel.icon || '🎬';
    document.getElementById('set-channel-name').value = channel.name;
    document.getElementById('set-channel-desc').value = channel.description || '';

    // Render sections
    renderSOPs(channel);
    renderTopics(channel);
    renderFiles(channel);

    dashboardOverlay.classList.remove('hidden');
  };

  document.getElementById('add-sop-btn').addEventListener('click', () => {
    document.getElementById('sop-input-hidden').click();
  });

  document.getElementById('sop-input-hidden').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error('Server response was not JSON:', text);
        throw new Error('Server returned an error. Check console for details.');
      }

      if (data.success) {
        const channel = channels.find(c => c.id === activeChannelId);
        if (!channel.sops) channel.sops = [];
        channel.sops.push({
          name: data.originalName,
          path: data.path
        });
        
        await saveChannel(channel);
        renderSOPs(channel);
      } else {
        throw new Error(data.error || 'Upload failed');
      }
    } catch (err) {
      alert('SOP Upload failed: ' + err.message);
    }
  });

  const renderSOPs = (channel) => {
    const list = document.getElementById('sop-list');
    list.innerHTML = `
      <div class="item-row">
        <div class="item-info">
          <span>📄</span>
          <strong>Current Active SOP (Text)</strong>
        </div>
        <button class="btn-ghost btn-sm" id="edit-sop-trigger">View/Edit</button>
      </div>
    `;
    
    // Add uploaded SOP files to the list
    if (channel.sops && channel.sops.length > 0) {
      channel.sops.forEach((sop, index) => {
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            <span>📎</span>
            <a href="${sop.path}" target="_blank" class="file-link">${sop.name}</a>
          </div>
          <button class="btn-ghost btn-sm remove-sop" data-index="${index}">✕</button>
        `;
        list.appendChild(row);
      });
    }

    document.getElementById('sop-editor').value = channel.sop || '';
    
    document.getElementById('edit-sop-trigger').onclick = (e) => {
      e.stopPropagation();
      const editor = document.getElementById('sop-editor');
      editor.classList.toggle('hidden');
      if (!editor.classList.contains('hidden')) {
        editor.focus();
      }
    };

    list.querySelectorAll('.remove-sop').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.dataset.index);
        channel.sops.splice(idx, 1);
        await saveChannel(channel);
        renderSOPs(channel);
      };
    });
  };

  const renderTopics = (channel) => {
    const list = document.getElementById('topics-list');
    list.innerHTML = '';
    const topics = channel.topics || [];
    topics.forEach((topic, index) => {
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <span>${topic}</span>
        <div class="item-actions">
          <button class="btn-primary btn-sm gen-topic" data-topic="${topic}">Generate</button>
          <button class="btn-ghost btn-sm remove-topic" data-index="${index}">✕</button>
        </div>
      `;
      list.appendChild(row);
    });

    list.querySelectorAll('.gen-topic').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        openComposer(activeChannelId, btn.dataset.topic);
      };
    });

    list.querySelectorAll('.remove-topic').forEach(btn => {
      btn.onclick = async () => {
        const idx = parseInt(btn.dataset.index);
        channel.topics.splice(idx, 1);
        await saveChannel(channel);
        renderTopics(channel);
        renderChannels();
      };
    });
  };

  const renderFiles = (channel) => {
    const list = document.getElementById('files-list');
    list.innerHTML = '';
    const files = channel.files || [];
    files.forEach((file, index) => {
      const isObject = typeof file === 'object';
      const fileName = isObject ? file.name : file;
      const filePath = isObject ? file.path : '#';
      
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          <span>📎</span>
          <a href="${filePath}" target="_blank" class="file-link">${fileName}</a>
        </div>
        <button class="btn-ghost btn-sm remove-file" data-index="${index}">✕</button>
      `;
      list.appendChild(row);
    });

    list.querySelectorAll('.remove-file').forEach(btn => {
      btn.onclick = async () => {
        const idx = parseInt(btn.dataset.index);
        channel.files.splice(idx, 1);
        await saveChannel(channel);
        renderFiles(channel);
        renderChannels();
      };
    });
  };

  const saveChannel = async (channel) => {
    await fetch('/api/channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(channel)
    });
  };

  // Listeners
  addChannelBtn.addEventListener('click', async () => {
    const newId = 'chan_' + Date.now();
    const newChannel = {
      id: newId,
      name: 'New Channel',
      description: 'Enter description...',
      sop: '',
      topics: [],
      files: [],
      icon: '🎬'
    };
    await saveChannel(newChannel);
    await fetchChannels();
    openDashboard(newId);
  });

  document.getElementById('add-topic-btn').addEventListener('click', async () => {
    const input = document.getElementById('new-topic-input');
    const topic = input.value.trim();
    if (!topic) return;

    const channel = channels.find(c => c.id === activeChannelId);
    if (!channel.topics) channel.topics = [];
    channel.topics.push(topic);
    
    input.value = '';
    await saveChannel(channel);
    renderTopics(channel);
    renderChannels();
  });

  document.getElementById('upload-file-btn').addEventListener('click', () => {
    document.getElementById('file-input-hidden').click();
  });

  document.getElementById('file-input-hidden').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error('Server response was not JSON:', text);
        throw new Error('Server returned an error. Check console for details.');
      }

      if (data.success) {
        const channel = channels.find(c => c.id === activeChannelId);
        if (!channel.files) channel.files = [];
        channel.files.push({
          name: data.originalName,
          path: data.path
        });
        
        await saveChannel(channel);
        renderFiles(channel);
        renderChannels();
      } else {
        throw new Error(data.error || 'Upload failed');
      }
    } catch (err) {
      alert('Upload failed: ' + err.message);
    }
  });

  document.getElementById('channel-settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const channel = channels.find(c => c.id === activeChannelId);
    channel.name = document.getElementById('set-channel-name').value;
    channel.description = document.getElementById('set-channel-desc').value;
    
    await saveChannel(channel);
    document.getElementById('dash-channel-name').textContent = channel.name;
    fetchChannels();
    alert('Settings updated!');
  });

  document.getElementById('delete-channel-btn').addEventListener('click', async () => {
    if (confirm('Are you sure you want to delete this channel?')) {
      await fetch(`/api/channels/${activeChannelId}`, { method: 'DELETE' });
      dashboardOverlay.classList.add('hidden');
      fetchChannels();
    }
  });

  document.getElementById('dash-generate-btn').addEventListener('click', () => {
    dashboardOverlay.classList.add('hidden');
    openComposer(activeChannelId);
  });

  closeDashboard.addEventListener('click', () => {
    // Auto-save SOP on close if editor is open
    const editor = document.getElementById('sop-editor');
    const channel = channels.find(c => c.id === activeChannelId);
    if (channel) {
      channel.sop = editor.value;
      saveChannel(channel);
    }
    dashboardOverlay.classList.add('hidden');
  });

  // Tab switching
  document.querySelectorAll('.dash-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.dash-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.dash-tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(tab.dataset.dashTab).classList.add('active');
    });
  });

  // --- GENERATION LOGIC ---

  const openComposer = (id, topic = '') => {
    const channel = channels.find(c => c.id === id);
    document.getElementById('generate-channel-id').value = id;
    document.getElementById('composer-title').textContent = `Active Job: ${channel.name}`;
    
    const topicInput = document.getElementById('topic');
    topicInput.value = topic;
    
    // Switch to active jobs view
    document.getElementById('nav-active-jobs').click();
    
    if (topic) {
      document.getElementById('generate-btn').focus();
    } else {
      topicInput.focus();
    }
  };

  const stopBtn = document.getElementById('stop-btn');

  stopBtn.addEventListener('click', async () => {
    if (confirm('Are you sure you want to stop the generation?')) {
      await fetch('/api/stop', { method: 'POST' });
      // Reset UI instantly
      generateBtn.disabled = false;
      stopBtn.disabled = true;
      
      const termStatus = document.querySelector('.terminal-status');
      if (termStatus) termStatus.classList.remove('active', 'error');
      
      document.querySelectorAll('.pipeline-step').forEach(el => {
        el.className = 'pipeline-step';
        const icon = el.querySelector('.pipeline-step-icon');
        if (icon) icon.textContent = '○';
      });
      
      alert('Generation stopped and engine terminated.');
    }
  });

  generateForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const topic = document.getElementById('topic').value.trim();
    const channelId = document.getElementById('generate-channel-id').value;

    if (!topic) return;

    generateBtn.disabled = true;
    stopBtn.disabled = false;
    stopBtn.textContent = 'Stop';
    
    document.getElementById('terminal-container').classList.remove('hidden');
    resultContainer.classList.add('hidden');
    
    const terminalOutput = document.getElementById('terminal-output');
    terminalOutput.textContent = '[SYSTEM] Initializing background engine...\n';

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, channelId })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to start generation');

      // Reset pipeline UI
      document.getElementById('pipeline-container').classList.remove('hidden');
      document.querySelectorAll('.pipeline-step').forEach(el => {
        el.className = 'pipeline-step';
      });

      // Start polling for logs
      const pollInterval = setInterval(async () => {
        try {
          const logRes = await fetch('/api/logs');
          const logData = await logRes.json();
          
          let rawLogs = logData.logs;

          // Parse pipeline updates
          const pipelineUpdates = [...rawLogs.matchAll(/\[PIPELINE_UPDATE\]\s*(\{.*\})/g)];
          pipelineUpdates.forEach(match => {
            try {
              const info = JSON.parse(match[1]);
              if (info.error) {
                document.querySelectorAll('.pipeline-step.active').forEach(el => el.classList.add('error'));
              } else if (info.step) {
                const stepEl = document.getElementById(`step-${info.step}`);
                if (stepEl) {
                  if (info.status === 'active') {
                    stepEl.classList.add('active');
                    stepEl.classList.remove('completed', 'error');
                  } else if (info.status === 'completed') {
                    stepEl.classList.remove('active', 'error');
                    stepEl.classList.add('completed');
                    stepEl.querySelector('.pipeline-step-icon').textContent = '✓';
                  } else if (info.status === 'pending') {
                    stepEl.className = 'pipeline-step';
                    stepEl.querySelector('.pipeline-step-icon').textContent = '○';
                  }
                }
              }
            } catch (e) {}
          });

          // Hide internal update lines from terminal output
          const displayLogs = rawLogs.replace(/\[PIPELINE_UPDATE\].*\n?/g, '');
          
          terminalOutput.textContent = displayLogs;
          terminalOutput.scrollTop = terminalOutput.scrollHeight;

          if (!logData.isGenerating) {
            clearInterval(pollInterval);
            generateBtn.disabled = false;
            stopBtn.disabled = true;
            document.querySelector('.terminal-status').classList.remove('active');
            
            if (rawLogs.includes('❌ FATAL ERROR') || rawLogs.includes('CLAUDE_LIMIT_REACHED') || rawLogs.includes('[ERROR]')) {
               document.querySelector('.terminal-status').classList.add('error');
               alert('Process failed or hit a limit! Check the terminal for details.');
            } else {
               alert('Process finished successfully!');
               await fetchChannels();
               renderChannels();
            }
          }
        } catch (e) {
          console.error('Polling error:', e);
        }
      }, 2000);

    } catch (error) {
      alert(`Error: ${error.message}`);
      generateBtn.disabled = false;
    }
  });

  // Tabs for results
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(tab.dataset.tab).classList.add('active');
    });
  });

  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const content = document.getElementById(btn.dataset.target).textContent;
      navigator.clipboard.writeText(content).then(() => {
        const oldText = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => btn.textContent = oldText, 2000);
      });
    });
  });

  fetchChannels();
});
