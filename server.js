const express = require('express');
const bodyParser = require('body-parser');
const { exec } = require('child_process');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || 'efaum-default-key';

app.use(bodyParser.json());
app.use(express.static('public'));

const fs = require('fs');
const path = require('path');
const PROJECTS_FILE = path.join(__dirname, 'projects.json');

// โหลดโปรเจกต์จากไฟล์ หรือใช้ค่าเริ่มต้น
const loadProjects = () => {
    if (fs.existsSync(PROJECTS_FILE)) {
        return JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf8'));
    }
    const defaultProjects = [
        { id: 'announcer', name: 'EfAum Announcer', port: 3000, path: '/Users/efaum/EfAumApplications/Efaum-Server', command: 'npm start', icon: '🎙️' },
        { id: 'supernumber', name: 'Supernumber Website', port: 8000, path: '/Users/efaum/Sites/localhost/Supernumber', command: 'php artisan serve', icon: '🌐' },
        { id: 'codex-bot', name: 'Telegram Codex Bot', port: null, scriptName: 'telegram-codex-bot.mjs', path: '/Users/efaum/Sites/localhost/Supernumber', command: 'npm run telegram:codex', icon: '🤖' }
    ];
    fs.writeFileSync(PROJECTS_FILE, JSON.stringify(defaultProjects, null, 2));
    return defaultProjects;
};

let projects = loadProjects();

// ระบบเก็บประวัติและตั้งค่าเดิม...
let speechHistory = [];
let settings = { voice: 'Kanya', rate: 175, pitch: 1 };

// ฟังก์ชันเช็คสถานะพอร์ต...
const checkPort = (port) => {
    return new Promise((resolve) => {
        const net = require('net');
        const socket = new net.Socket();
        socket.setTimeout(400);
        socket.on('connect', () => { socket.destroy(); resolve(true); });
        socket.on('timeout', () => { socket.destroy(); resolve(false); });
        socket.on('error', () => { socket.destroy(); resolve(false); });
        socket.connect(port, '127.0.0.1');
    });
};

// ฟังก์ชันเช็คสถานะ Process...
const checkProcess = (name) => {
    return new Promise((resolve) => {
        exec(`ps aux | grep ${name} | grep -v grep`, (err, stdout) => {
            resolve(stdout.length > 0);
        });
    });
};

// API สำหรับ Dashboard
app.get('/api/projects', async (req, res) => {
    const updatedProjects = await Promise.all(projects.map(async (p) => {
        let isOnline = false;
        if (p.port) isOnline = await checkPort(p.port);
        else if (p.scriptName) isOnline = await checkProcess(p.scriptName || p.id);
        return { ...p, isOnline };
    }));
    res.json(updatedProjects);
});

app.post('/api/projects', (req, res) => {
    const newProject = {
        id: 'proj-' + Date.now(),
        icon: '📁',
        ...req.body
    };
    projects.push(newProject);
    fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2));
    res.json(newProject);
});

app.delete('/api/projects/:id', (req, res) => {
    projects = projects.filter(p => p.id !== req.params.id);
    fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2));
    res.json({ success: true });
});

app.get('/api/history', (req, res) => res.json(speechHistory));
app.get('/api/settings', (req, res) => res.json(settings));
app.post('/api/settings', (req, res) => {
    settings = { ...settings, ...req.body };
    res.json(settings);
});

// ระบบคิวเสียง (Speech Queue System)
let speechQueue = [];
let isSpeaking = false;

const processQueue = () => {
    if (speechQueue.length === 0 || isSpeaking) return;

    isSpeaking = true;
    const { message, voice, project, timestamp } = speechQueue.shift();
    
    // บันทึกลงประวัติ
    speechHistory.unshift({ project, message, timestamp, status: 'spoken' });
    if (speechHistory.length > 50) speechHistory.pop();

    console.log(`[Announcing]: ${message}`);
    
    const activeVoice = voice || settings.voice;
    const activeRate = settings.rate;
    
    // สั่งงาน macOS 'say'
    const command = `say -v ${activeVoice} -r ${activeRate} "${message.replace(/"/g, '')}"`;
    
    exec(command, (error) => {
        if (error) console.error(`Exec error: ${error}`);
        isSpeaking = false;
        processQueue();
    });
};

// Endpoint รับการแจ้งเตือนเดิม (ปรับปรุงให้เก็บประวัติ)
app.post('/announce', (req, res) => {
    const { project, message, voice, apiKey } = req.body;

    if (apiKey !== API_KEY) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!message) {
        return res.status(400).json({ error: 'Message required' });
    }

    const timestamp = new Date().toLocaleTimeString('th-TH');
    speechQueue.push({ project, message, voice, timestamp });
    processQueue();

    res.json({ status: 'queued' });
});

app.get('/status', (req, res) => {
    res.json({ 
        status: 'online', 
        isSpeaking, 
        queueLength: speechQueue.length 
    });
});

// API สำหรับสั่งงาน Project (Start/Stop/Restart)
app.post('/api/projects/:id/command', async (req, res) => {
    const { action } = req.body;
    const project = projects.find(p => p.id === req.params.id);
    
    if (!project) {
        return res.status(404).json({ error: 'Project not found' });
    }

    const processIdentifier = project.scriptName || project.id;
    console.log(`[Project Command]: ${project.name} -> ${action}`);

    // 1. หยุดโปรเซสเดิมถ้าเป็น stop หรือ restart
    if (action === 'stop' || action === 'restart') {
        try {
            await new Promise((resolve) => {
                // ใช้ pkill -f เพื่อฆ่าโปรเซสที่มีชื่อสคริปต์หรือ id ใน command line
                exec(`pkill -f "${processIdentifier}"`, (err) => {
                    // ไม่ต้องเช็ค error เพราะถ้าไม่มีโปรเซสอยู่แล้ว pkill จะคืนค่า error
                    resolve();
                });
            });
            console.log(`[Project Command]: Stopped ${processIdentifier}`);
        } catch (e) {
            console.error(`Error stopping ${project.name}:`, e);
        }
    }

    // 2. เริ่มโปรเซสใหม่ถ้าเป็น start หรือ restart
    if (action === 'start' || action === 'restart') {
        if (project.command && project.path) {
            const cmd = `cd "${project.path}" && ${project.command} &`;
            console.log(`[Project Command]: Executing -> ${cmd}`);
            
            // ใช้ exec แบบไม่รอผล (รัน background)
            const child = exec(cmd, (error) => {
                if (error && action !== 'restart') {
                    // ถ้า restart อาจจะ error ตอนฆ่าโปรเซสเก่าได้ เลยเช็คแยก
                    console.error(`Error starting project ${project.name}: ${error}`);
                }
            });
            
            // ป้องกัน Zombie process หรือการบล็อก Event Loop
            child.unref();
        } else {
            return res.status(400).json({ error: 'Command or Path missing for this project' });
        }
    }

    res.json({ success: true, action, projectId: project.id });
});

app.listen(port, () => {
    console.log(`-------------------------------------------`);
    console.log(`🎙️ EfAum-Server is running on port ${port}`);
    console.log(`🔑 Default API Key: ${API_KEY}`);
    console.log(`-------------------------------------------`);
});
