(() => {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  /* 1. Cursor-following spotlight, crosshair lines & coordinate reticle */
  const reticle = document.getElementById('crosshair-reticle');
  const coords = document.getElementById('reticle-coords');
  const root = document.documentElement;

  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight / 2;
  let currentX = targetX;
  let currentY = targetY;
  let pointerActive = false;

  if (finePointer && !prefersReduced) {
    window.addEventListener('pointermove', (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!pointerActive) {
        pointerActive = true;
        document.body.classList.add('has-pointer');
      }
      const interactive = e.target.closest('a, button, input, .glow-card, .pill');
      reticle.classList.toggle('is-hovering', Boolean(interactive));
    }, { passive: true });

    window.addEventListener('pointerleave', () => {
      pointerActive = false;
      document.body.classList.remove('has-pointer');
    });

    const animateCursor = () => {
      currentX += (targetX - currentX) * 0.22;
      currentY += (targetY - currentY) * 0.22;

      root.style.setProperty('--mx', `${currentX.toFixed(1)}px`);
      root.style.setProperty('--my', `${currentY.toFixed(1)}px`);

      reticle.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;
      coords.textContent = `X:${String(Math.round(currentX)).padStart(4, '0')} Y:${String(Math.round(currentY)).padStart(4, '0')}`;
      requestAnimationFrame(animateCursor);
    };
    requestAnimationFrame(animateCursor);
  }

  /* 2. Per-card cursor spotlight + subtle 3D magnetic tilt */
  document.querySelectorAll('.glow-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--card-x', `${x}px`);
      card.style.setProperty('--card-y', `${y}px`);

      if (!prefersReduced && finePointer && card.hasAttribute('data-tilt')) {
        const rotateY = ((x / rect.width) - 0.5) * 5;
        const rotateX = ((y / rect.height) - 0.5) * -5;
        card.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-2px)`;
      }
    });

    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });

  /* 3. Interactive packet-network canvas + water-ripple & meteor wake */
  const canvas = document.getElementById('net-canvas');
  if (canvas && !prefersReduced) {
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    const nodes = [];
    const ripples = [];
    const wakeTrail = [];
    let lastRippleX = currentX;
    let lastRippleY = currentY;
    const nodeCount = Math.min(48, Math.max(22, Math.floor(window.innerWidth / 32)));

    const spawnRipple = (x, y, maxR = 54, strength = 0.55) => {
      if (ripples.length >= 28) ripples.shift();
      ripples.push({ x, y, r: 6, maxR, strength });
    };

    if (finePointer) {
      window.addEventListener('pointerdown', (e) => {
        spawnRipple(e.clientX, e.clientY, 85, 0.8);
        spawnRipple(e.clientX, e.clientY, 50, 0.55);
      }, { passive: true });
    }

    const resize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    for (let i = 0; i < nodeCount; i += 1) {
      nodes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        r: Math.random() * 1.5 + 1
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      if (pointerActive && finePointer) {
        wakeTrail.push({ x: currentX, y: currentY });
        if (wakeTrail.length > 16) wakeTrail.shift();

        const moveDist = Math.hypot(currentX - lastRippleX, currentY - lastRippleY);
        if (moveDist >= 18) {
          const speedBoost = Math.min(34, moveDist * 0.55);
          spawnRipple(currentX, currentY, 44 + speedBoost, Math.min(0.68, 0.36 + moveDist * 0.008));
          lastRippleX = currentX;
          lastRippleY = currentY;
        }
      } else if (wakeTrail.length > 0) {
        wakeTrail.shift();
      }

      /* Draw meteor wake ribbon behind gliding orb */
      if (wakeTrail.length > 2) {
        for (let i = 1; i < wakeTrail.length; i += 1) {
          const p0 = wakeTrail[i - 1];
          const p1 = wakeTrail[i];
          const progress = i / wakeTrail.length;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = `rgba(0, 245, 212, ${(progress * 0.48).toFixed(3)})`;
          ctx.lineWidth = progress * 4.2;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      /* Draw expanding concentric water-surface ripples */
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.r += 1.35;
        const life = 1 - rp.r / rp.maxR;
        if (life <= 0) {
          ripples.splice(i, 1);
          continue;
        }

        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 245, 212, ${(life * rp.strength).toFixed(3)})`;
        ctx.lineWidth = 1.6 * life + 0.4;
        ctx.stroke();

        if (rp.r > 14) {
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r - 8, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(56, 189, 248, ${(life * rp.strength * 0.55).toFixed(3)})`;
          ctx.lineWidth = 1.1 * life + 0.3;
          ctx.stroke();
        }
      }

      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;

        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.62)';
        ctx.fill();

        for (let j = i + 1; j < nodes.length; j += 1) {
          const m = nodes[j];
          const dx = n.x - m.x;
          const dy = n.y - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 145) {
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - dist / 145) * 0.28})`;
            ctx.lineWidth = 1.05;
            ctx.stroke();
          }
        }

        if (pointerActive) {
          const cdx = n.x - currentX;
          const cdy = n.y - currentY;
          const cdist = Math.hypot(cdx, cdy);
          if (cdist < 220) {
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(currentX, currentY);
            ctx.strokeStyle = `rgba(0, 245, 212, ${(1 - cdist / 220) * 0.72})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  /* 4. Typed cycling role subtitle */
  const typedEl = document.getElementById('typed-role');
  const roles = [
    'Multithreaded C++ Systems',
    'Blue Team & Network Security',
    'Live Packet Inspection & IDS',
    'Digital Forensics & Secure Coding'
  ];
  if (typedEl && !prefersReduced) {
    let roleIdx = 0;
    let charIdx = roles[0].length;
    let deleting = true;

    const tick = () => {
      const current = roles[roleIdx];
      if (deleting) {
        charIdx -= 1;
        typedEl.textContent = current.slice(0, charIdx);
        if (charIdx <= 0) {
          deleting = false;
          roleIdx = (roleIdx + 1) % roles.length;
          setTimeout(tick, 350);
          return;
        }
        setTimeout(tick, 32);
      } else {
        charIdx += 1;
        typedEl.textContent = current.slice(0, charIdx);
        if (charIdx >= current.length) {
          deleting = true;
          setTimeout(tick, 1800);
          return;
        }
        setTimeout(tick, 55);
      }
    };
    setTimeout(tick, 1800);
  }

  /* 5. Interactive terminal console */
  const terminalOutput = document.getElementById('terminal-output');
  const terminalForm = document.getElementById('terminal-form');
  const terminalInput = document.getElementById('terminal-input');

  const commands = {
    help: [
      'Available commands: whoami, projects, skills, certs, contact, clear'
    ],
    whoami: [
      'Aditya Singh — B.Tech CSE (Cyber Security & Digital Forensics) @ VIT (2023-2027)',
      'CGPA: 7.65 / 10.0 | Focus: Blue Team, C++ Multithreading & Network Security'
    ],
    projects: [
      '1. Crew AI: Multi-Agent Software Orchestration Engine (C++, libcurl, Groq REST API)',
      '2. High-Performance Network Packet Analyzer & IDS (C++, libpcap, Raw Sockets)',
      '3. Desi Delight Restaurant Web Application (HTML, CSS, Netlify)'
    ],
    skills: [
      'Languages: C++, SQL, HTML, CSS, JavaScript',
      'Security/Libs: Wireshark, Nmap, tcpdump, Burp Suite, libpcap, libcurl, nlohmann/json, JWT',
      'Cloud/OS: AWS (EC2, IAM, S3, EKS, ECS, Fargate, ECR, Snowball, Beanstalk), Linux, Windows'
    ],
    certs: [
      '• Generative AI Fundamentals — IBM',
      '• Google IT Support Professional Certificate — Google (Credly)',
      '• Computer Networking (Bits and Bytes) — Coursera',
      '• Entrepreneurship — NPTEL'
    ],
    contact: [
      'Email: adityasingh.werken@gmail.com',
      'LinkedIn: linkedin.com/in/aditya-singh-vit-27-blueteam',
      'GitHub: github.com/AdityaSingh-VIT'
    ]
  };

  const appendLine = (text, cls = 't-muted') => {
    const div = document.createElement('div');
    div.className = cls;
    div.textContent = text;
    terminalOutput.appendChild(div);
  };

  const runCommand = (raw) => {
    const cmd = raw.trim().toLowerCase();
    if (!cmd) return;
    if (cmd === 'clear') {
      terminalOutput.innerHTML = '';
      appendLine('[READY] Terminal cleared. Type "help" for commands.', 't-accent');
      return;
    }
    const promptLine = document.createElement('div');
    promptLine.className = 't-line';
    const promptSpan = document.createElement('span');
    promptSpan.className = 't-prompt';
    promptSpan.textContent = 'aditya@kali:~$ ';
    promptLine.appendChild(promptSpan);
    promptLine.appendChild(document.createTextNode(cmd));
    terminalOutput.appendChild(promptLine);

    const lines = commands[cmd];
    if (lines) {
      lines.forEach((line) => appendLine(line, 't-muted'));
    } else {
      appendLine(`Unknown command "${cmd}". Type "help" for valid commands.`, 't-accent');
    }
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
  };

  document.querySelectorAll('.chip[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => runCommand(btn.dataset.cmd));
  });

  if (terminalForm) {
    terminalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runCommand(terminalInput.value);
      terminalInput.value = '';
    });
  }

  /* 6. Skill category filtering */
  const filterButtons = document.querySelectorAll('.filter-btn');
  const skillCards = document.querySelectorAll('.skill-card');

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      skillCards.forEach((card) => {
        const match = filter === 'all' || card.dataset.category === filter;
        card.classList.toggle('is-hidden', !match);
      });
    });
  });

  /* 7. Copy email toast */
  const copyBtn = document.getElementById('copy-email-btn');
  const toast = document.getElementById('toast');
  let toastTimer = null;

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText('adityasingh.werken@gmail.com');
        toast.textContent = 'Copied: adityasingh.werken@gmail.com';
      } catch {
        toast.textContent = 'Email: adityasingh.werken@gmail.com';
      }
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
    });
  }
})();
