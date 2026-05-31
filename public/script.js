let allProjects = [];

document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const projectGrid = document.getElementById('project-grid');
    const viewHub = document.getElementById('view-hub');
    const viewAnnouncer = document.getElementById('view-announcer');
    const viewProjectDetail = document.getElementById('view-project-detail');
    
    // TTS Elements
    const btnSpeak = document.getElementById('btn-speak');
    const quickMessage = document.getElementById('quick-message');
    const historyList = document.getElementById('history-list');
    const settingVoice = document.getElementById('setting-voice');
    const settingRate = document.getElementById('setting-rate');
    const valRate = document.getElementById('val-rate');
    const btnSaveSettings = document.getElementById('btn-save-settings');

    // 1. ระบบ Navigation
    window.showView = (viewName, projectId = null) => {
        // Hide all views
        [viewHub, viewAnnouncer, viewProjectDetail].forEach(v => v.style.display = 'none');
        
        if (viewName === 'hub') {
            viewHub.style.display = 'block';
            loadProjects();
        } else if (viewName === 'announcer') {
            viewAnnouncer.style.display = 'block';
            loadSettings();
            loadHistory();
        } else if (viewName === 'detail' && projectId) {
            viewProjectDetail.style.display = 'block';
            renderProjectDetail(projectId);
        }
    };

    // 2. ระบบโหลดโปรเจกต์และเช็คสถานะ
    const loadProjects = async () => {
        try {
            const res = await fetch('/api/projects');
            allProjects = await res.json();
            
            projectGrid.innerHTML = allProjects.map(p => `
                <div class="project-card ${p.isOnline ? 'online' : 'offline'}" onclick="handleProjectClick('${p.id}')">
                    <button class="delete-btn" onclick="deleteProject(event, '${p.id}')">Delete</button>
                    <span class="project-icon">${p.icon}</span>
                    <h3>${p.name}</h3>
                    <span class="card-status">${p.isOnline ? '● Online' : '○ Offline'}</span>
                </div>
            `).join('');
        } catch (err) {
            projectGrid.innerHTML = '<div class="error">ไม่สามารถเชื่อมต่อ Server ได้</div>';
        }
    };

    // 3. ระบบจัดการ Modal
    window.openModal = () => document.getElementById('add-modal').style.display = 'flex';
    window.closeModal = () => document.getElementById('add-modal').style.display = 'none';

    window.saveNewProject = async () => {
        const name = document.getElementById('new-proj-name').value;
        const port = document.getElementById('new-proj-port').value;
        const path = document.getElementById('new-proj-path').value;
        const command = document.getElementById('new-proj-command').value;

        if (!name || !path) return alert('กรุณากรอกชื่อและที่อยู่โปรเจกต์');

        await fetch('/api/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, port: port ? parseInt(port) : null, path, command })
        });

        closeModal();
        loadProjects();
    };

    window.deleteProject = async (e, id) => {
        e.stopPropagation();
        if (!confirm('ยืนยันการลบโปรเจกต์นี้?')) return;
        await fetch(`/api/projects/${id}`, { method: 'DELETE' });
        loadProjects();
    };

    window.handleProjectClick = (id) => {
        if (id === 'announcer') {
            showView('announcer');
        } else {
            showView('detail', id);
        }
    };

    const renderProjectDetail = (id) => {
        const p = allProjects.find(item => item.id === id);
        if (!p) return;

        document.getElementById('detail-title').textContent = p.name;
        document.getElementById('detail-path').textContent = p.path;
        document.getElementById('detail-command').textContent = p.command;
        
        const statusEl = document.getElementById('detail-status');
        statusEl.textContent = p.isOnline ? 'Online' : 'Offline';
        statusEl.className = `status-badge ${p.isOnline ? 'online' : 'offline'}`;

        // Setup Actions
        const startBtn = document.getElementById('btn-start');
        const stopBtn = document.getElementById('btn-stop');
        const restartBtn = document.getElementById('btn-restart');

        // ล้าง Event listener เก่า (ถ้ามี) โดยการ clone node
        const newStart = startBtn.cloneNode(true);
        const newStop = stopBtn.cloneNode(true);
        const newRestart = restartBtn.cloneNode(true);
        
        startBtn.parentNode.replaceChild(newStart, startBtn);
        stopBtn.parentNode.replaceChild(newStop, stopBtn);
        restartBtn.parentNode.replaceChild(newRestart, restartBtn);

        newStart.addEventListener('click', (e) => handleProjectAction(e, p.id, 'start'));
        newStop.addEventListener('click', (e) => handleProjectAction(e, p.id, 'stop'));
        newRestart.addEventListener('click', (e) => handleProjectAction(e, p.id, 'restart'));

        // อัปเดตการเปิดปิดปุ่มตามสถานะ
        newStart.disabled = p.isOnline;
        newStop.disabled = !p.isOnline;
    };

    window.handleProjectAction = async (e, id, action) => {
        try {
            const btn = e ? e.currentTarget : null;
            if (btn) btn.classList.add('loading');
            
            const res = await fetch(`/api/projects/${id}/command`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action })
            });
            const data = await res.json();
            
            if (data.success) {
                // รอสักครู่แล้วโหลดข้อมูลใหม่
                setTimeout(() => {
                    if (btn) btn.classList.remove('loading');
                    loadProjects().then(() => renderProjectDetail(id));
                }, 1500);
            }
        } catch (err) {
            console.error('Action failed:', err);
            alert('ไม่สามารถส่งคำสั่งได้');
            const btn = e ? e.currentTarget : null;
            if (btn) btn.classList.remove('loading');
        }
    };

    // 3. ระบบ TTS เดิม (ยกมาไว้ที่นี่)
    const loadSettings = async () => {
        const res = await fetch('/api/settings');
        const data = await res.json();
        settingVoice.value = data.voice;
        settingRate.value = data.rate;
        valRate.textContent = data.rate;
    };

    const loadHistory = async () => {
        const res = await fetch('/api/history');
        const history = await res.json();
        if (history.length === 0) {
            historyList.innerHTML = '<div class="empty-state">ยังไม่มีรายการประกาศ</div>';
            return;
        }
        historyList.innerHTML = history.map(item => `
            <div class="history-item">
                <div class="history-header">
                    <span>${item.project || 'Manual'}</span>
                    <span>${item.timestamp}</span>
                </div>
                <div class="history-msg">${item.message}</div>
            </div>
        `).join('');
    };

    btnSpeak.addEventListener('click', async () => {
        const message = quickMessage.value.trim();
        if (!message) return;
        await fetch('/announce', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ project: 'Manual', message, apiKey: 'efaum-secret-key-789' })
        });
        quickMessage.value = '';
        loadHistory();
    });

    settingRate.addEventListener('input', (e) => valRate.textContent = e.target.value);

    btnSaveSettings.addEventListener('click', async () => {
        await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ voice: settingVoice.value, rate: parseInt(settingRate.value) })
        });
        alert('บันทึกเรียบร้อย');
    });

    // เริ่มต้นหน้าแรก
    loadProjects();
    setInterval(loadProjects, 5000); // อัปเดตสถานะทุก 5 วินาที
});
