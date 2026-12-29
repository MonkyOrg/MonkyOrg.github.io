(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const panels = [...document.querySelectorAll('.panel')];
  const progress = document.querySelector('.progress');

  // Posição da tela na página como se ela não estivesse presa no topo.
  function naturalTop(index) {
    let top = panels[0].parentElement.offsetTop;
    for (let i = 0; i < index; i++) top += panels[i].offsetHeight + parseFloat(getComputedStyle(panels[i + 1]).marginTop);
    return top;
  }

  let frame = 0;
  function measure() {
    frame = 0;
    measureProgress();
    for (const panel of panels) {
      const top = panel.getBoundingClientRect().top / innerHeight;
      panel.style.setProperty('--p', reduced.matches ? 1 : Math.min(1, Math.max(0, (0.9 - top) / 0.75)).toFixed(3));
    }
  }
  function measureProgress() {
    const travel = document.documentElement.scrollHeight - innerHeight;
    const done = travel > 0 ? Math.min(1, Math.max(0, scrollY / travel)) : 0;
    progress.style.setProperty('--done', done.toFixed(4));
    progress.classList.toggle('shown', scrollY > 8);
    progress.classList.toggle('end', done > 0.995);
  }
  const schedule = () => { frame ||= requestAnimationFrame(measure); };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  measure();

  // Ao voltar com Shift+Tab, a tela com o foco pode estar coberta pela seguinte.
  document.addEventListener('focusin', ({ target }) => {
    const index = panels.indexOf(target.closest('.panel'));
    const next = panels[index + 1];
    if (index < 0 || !next || getComputedStyle(next).position !== 'sticky') return;
    if (next.getBoundingClientRect().top < target.getBoundingClientRect().bottom + 24) scrollTo({ top: naturalTop(index) });
  });

  // Gravações do aplicativo: só baixam e tocam perto da tela.
  for (const box of document.querySelectorAll('.video')) {
    const video = box.querySelector('video');
    const button = box.querySelector('button');
    let wanted = !reduced.matches;
    let visible = false;
    const update = () => {
      box.classList.toggle('playing', wanted);
      button.setAttribute('aria-label', wanted ? box.dataset.pause : box.dataset.play);
      if (!wanted || !visible) return video.pause();
      if (!video.src) video.src = video.dataset.src;
      video.play().catch((error) => {
        if (error.name === 'AbortError') return;
        wanted = false;
        update();
      });
    };
    video.addEventListener('playing', () => video.classList.add('on'));
    button.addEventListener('click', () => { wanted = !wanted; update(); });
    reduced.addEventListener('change', () => { wanted = !reduced.matches; update(); });
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }, { threshold: 0.15 }).observe(box);
    update();
  }

  // Ondas de voz saindo do mascote.
  const canvas = document.getElementById('rings');
  const mascot = document.getElementById('mascot');
  const context = canvas.getContext('2d');
  const pointer = { x: 0, y: 0, toX: 0, toY: 0 };
  const LINES = 24;
  function draw(time) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 1.5);
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    pointer.x += (pointer.toX - pointer.x) * 0.05;
    pointer.y += (pointer.toY - pointer.y) * 0.05;
    const box = canvas.getBoundingClientRect();
    const face = mascot.getBoundingClientRect();
    const x = face.left - box.left + face.width / 2;
    const y = face.top - box.top + face.height / 2;
    for (let i = 0; i < LINES; i++) {
      const far = i / (LINES - 1);
      const radius = face.width * (0.56 + far * 1.5);
      const swing = face.width * (0.012 + far * 0.075);
      context.beginPath();
      for (let step = 0; step <= 120; step++) {
        const angle = (step / 120) * Math.PI * 2;
        const wave = Math.sin(angle * 5 + time * 0.7 - i * 0.32) * 0.6 + Math.sin(angle * 3 - time * 0.5 + i * 0.5) * 0.4;
        const r = radius + wave * swing;
        const px = x + Math.cos(angle) * r + pointer.x * far * 46;
        const py = y + Math.sin(angle) * r + pointer.y * far * 46;
        if (step) context.lineTo(px, py); else context.moveTo(px, py);
      }
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.6 - i * 0.55);
      context.strokeStyle = `rgb(${245 - 157 * far} ${185 - 84 * far} ${95 + 147 * far} / ${(1 - far) ** 1.3 * (0.3 + pulse * 0.6)})`;
      context.lineWidth = 2.2 - far;
      context.stroke();
    }
  }

  let loop = 0;
  let onScreen = true;
  const animate = (time) => { draw(time / 1000); loop = requestAnimationFrame(animate); };
  function play() {
    cancelAnimationFrame(loop);
    if (reduced.matches) draw(2);
    else if (onScreen) loop = requestAnimationFrame(animate);
  }
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; play(); }).observe(canvas);
  new ResizeObserver(play).observe(mascot);
  reduced.addEventListener('change', play);
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointer.toX = (event.clientX / innerWidth) * 2 - 1;
    pointer.toY = (event.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
})();
