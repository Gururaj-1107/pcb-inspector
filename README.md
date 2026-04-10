# PCB Inspection System & Process State Transition Simulator

---
## ✨ Features
- **Process Creation** — Add custom processes with name, burst time, priority, open files
- **Live PCB Inspector** — Click any process to see all 7 PCB sections update in real time
- **State Transitions** — Visual: NEW → READY → RUNNING → WAITING → TERMINATED
- **Queue View** — Live Ready Queue, Running, Waiting, and Terminated queues
- **Priority Scheduling** — Adjust priority mid-simulation with slider; scheduler re-evaluates instantly
- **Interrupt Simulation** — Fire manual interrupts on running processes
- **I/O Simulation** — Random I/O bursts automatically block processes
- **Event Log** — Full timestamped system log of every state change
- **Context Switch Counter** — Per-process context switch tracking
- **Memory Layout** — Code, Data, Stack, Heap segments with bar visualization
- **System Stats** — Total, Running, Ready, Completed process counts
- **Demo Mode** — Load 5 realistic processes instantly

---

## 📚 OS Concepts Demonstrated
1. Process Control Block (PCB) structure and fields
2. Five-state process model (New, Ready, Running, Waiting, Terminated)
3. Priority-based CPU scheduling
4. Interrupt handling and process preemption
5. Context switching
6. I/O burst and blocking behavior
7. Ready queue and waiting queue management
8. Turnaround time and waiting time calculation
9. Program counter and register management
10. Memory segmentation (Code, Data, Stack, Heap)

