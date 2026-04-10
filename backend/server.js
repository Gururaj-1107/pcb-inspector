const express = require('express');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());

// In-memory process store
let processes = [];
let eventLog = [];
let nextPid = 1001;
let simulationInterval = null;
let currentTime = 0;

function log(msg) {
  const entry = { time: currentTime, message: msg, id: Date.now() + Math.random() };
  eventLog.unshift(entry);
  if (eventLog.length > 50) eventLog.pop();
}

function createPCB(data) {
  return {
    pid: nextPid++,
    parentPid: data.parentPid || 0,
    name: data.name || `Process_${nextPid}`,
    state: 'NEW',
    priority: data.priority || 1,
    arrivalTime: currentTime,
    burstTime: data.burstTime || 5,
    remainingTime: data.burstTime || 5,
    waitingTime: 0,
    turnaroundTime: 0,
    programCounter: Math.floor(Math.random() * 9000) + 1000,
    registers: {
      AX: Math.floor(Math.random() * 65535),
      BX: Math.floor(Math.random() * 65535),
      CX: Math.floor(Math.random() * 65535),
      SP: Math.floor(Math.random() * 65535),
    },
    memory: {
      code: data.codeSize || Math.floor(Math.random() * 512) + 64,
      data: data.dataSize || Math.floor(Math.random() * 256) + 32,
      stack: data.stackSize || Math.floor(Math.random() * 128) + 16,
      heap: data.heapSize || Math.floor(Math.random() * 256) + 32,
    },
    openFiles: data.openFiles || [],
    ioRequest: null,
    ioRemaining: 0,
    contextSwitches: 0,
    createdAt: currentTime,
    completedAt: null,
    interrupts: [],
  };
}

function tick() {
  currentTime++;

  const running = processes.find(p => p.state === 'RUNNING');
  const ready = processes.filter(p => p.state === 'READY').sort((a, b) => b.priority - a.priority);
  const waiting = processes.filter(p => p.state === 'WAITING');
  const newProcs = processes.filter(p => p.state === 'NEW');

  // NEW → READY
  newProcs.forEach(p => {
    p.state = 'READY';
    log(`[T=${currentTime}] Process ${p.name} (PID:${p.pid}) admitted to Ready Queue`);
  });

  // I/O completion
  waiting.forEach(p => {
    p.ioRemaining--;
    if (p.ioRemaining <= 0) {
      p.state = 'READY';
      p.ioRequest = null;
      log(`[T=${currentTime}] Process ${p.name} (PID:${p.pid}) I/O complete → Ready`);
    }
  });

  if (running) {
    running.remainingTime--;
    running.programCounter += Math.floor(Math.random() * 4) + 1;
    running.registers.AX = (running.registers.AX + Math.floor(Math.random() * 100)) % 65535;
    running.registers.BX = (running.registers.BX + Math.floor(Math.random() * 50)) % 65535;

    // Random I/O interrupt
    if (Math.random() < 0.08 && running.remainingTime > 1) {
      running.state = 'WAITING';
      running.ioRequest = `disk_read_${Math.floor(Math.random() * 100)}`;
      running.ioRemaining = Math.floor(Math.random() * 3) + 2;
      running.interrupts.push({ type: 'I/O', time: currentTime });
      log(`[T=${currentTime}] INTERRUPT: ${running.name} (PID:${running.pid}) issued I/O request → Waiting`);
    } else if (running.remainingTime <= 0) {
      running.state = 'TERMINATED';
      running.completedAt = currentTime;
      running.turnaroundTime = currentTime - running.arrivalTime;
      running.remainingTime = 0;
      log(`[T=${currentTime}] Process ${running.name} (PID:${running.pid}) COMPLETED. TAT=${running.turnaroundTime}`);
    }
  } else {
    // Dispatch highest priority ready process
    if (ready.length > 0) {
      const next = ready[0];
      next.state = 'RUNNING';
      next.contextSwitches++;
      log(`[T=${currentTime}] DISPATCH: ${next.name} (PID:${next.pid}) → Running [Priority:${next.priority}]`);
    }
  }

  // Increment waiting time for ready processes
  processes.filter(p => p.state === 'READY').forEach(p => p.waitingTime++);
}

// Routes
app.get('/api/processes', (req, res) => {
  res.json({ processes, currentTime, eventLog: eventLog.slice(0, 20) });
});

app.post('/api/process', (req, res) => {
  const pcb = createPCB(req.body);
  processes.push(pcb);
  log(`[T=${currentTime}] Process ${pcb.name} (PID:${pcb.pid}) CREATED with Priority:${pcb.priority}`);
  res.json(pcb);
});

app.delete('/api/process/:pid', (req, res) => {
  const pid = parseInt(req.params.pid);
  const proc = processes.find(p => p.pid === pid);
  if (proc) {
    proc.state = 'TERMINATED';
    proc.completedAt = currentTime;
    log(`[T=${currentTime}] Process ${proc.name} (PID:${pid}) forcefully TERMINATED`);
  }
  res.json({ ok: true });
});

app.post('/api/interrupt/:pid', (req, res) => {
  const pid = parseInt(req.params.pid);
  const proc = processes.find(p => p.pid === pid && p.state === 'RUNNING');
  if (proc) {
    proc.state = 'WAITING';
    proc.ioRequest = 'manual_interrupt';
    proc.ioRemaining = req.body.duration || 3;
    proc.interrupts.push({ type: 'MANUAL', time: currentTime });
    log(`[T=${currentTime}] MANUAL INTERRUPT fired on ${proc.name} (PID:${pid}) → Waiting`);
    res.json({ ok: true });
  } else {
    res.json({ ok: false, msg: 'Process not running' });
  }
});

app.post('/api/priority/:pid', (req, res) => {
  const pid = parseInt(req.params.pid);
  const proc = processes.find(p => p.pid === pid);
  if (proc) {
    const old = proc.priority;
    proc.priority = req.body.priority;
    log(`[T=${currentTime}] Priority of ${proc.name} (PID:${pid}) changed: ${old} → ${proc.priority}`);
    res.json({ ok: true });
  } else {
    res.json({ ok: false });
  }
});

app.post('/api/simulate/start', (req, res) => {
  if (!simulationInterval) {
    simulationInterval = setInterval(tick, 1000);
    log(`[T=${currentTime}] ── Simulation STARTED ──`);
  }
  res.json({ ok: true });
});

app.post('/api/simulate/stop', (req, res) => {
  if (simulationInterval) {
    clearInterval(simulationInterval);
    simulationInterval = null;
    log(`[T=${currentTime}] ── Simulation PAUSED ──`);
  }
  res.json({ ok: true });
});

app.post('/api/simulate/reset', (req, res) => {
  if (simulationInterval) { clearInterval(simulationInterval); simulationInterval = null; }
  processes = [];
  eventLog = [];
  currentTime = 0;
  nextPid = 1001;
  log(`[T=0] ── System RESET ──`);
  res.json({ ok: true });
});

app.post('/api/simulate/step', (req, res) => {
  tick();
  res.json({ ok: true, currentTime });
});

app.listen(3001, () => console.log('PCB Inspector Backend running on port 3001'));
