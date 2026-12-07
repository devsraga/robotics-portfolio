(() => {
  const section = document.getElementById('replay');
  const video = section.querySelector('video');
  const panel = section.querySelector('[data-replay-plots]');
  const reading = panel.querySelector('[data-replay-reading]');
  const charts = [...panel.querySelectorAll('canvas')].map(canvas => ({
    canvas,
    context: canvas.getContext('2d'),
    ticks: canvas.dataset.replayChart === 'zoom' ? [-2, -1, 0, 1, 2] : [-180, -90, 0, 90, 180]
  }));
  const root = document.documentElement;
  const sign = value => String(value).replace('-', '−');

  async function startReplay() {
    const response = await fetch('data/state-feedback-replay.csv');
    if (!response.ok) throw new Error('Could not load the angle measurements.');
    const rows = (await response.text()).trim().split(/\r?\n/).slice(1);
    const samples = rows.map(row => {
      const [time, , error] = row.split(',').map(Number);
      return { time, error };
    });
    if (samples.length < 2 || samples.some(({ time, error }) => !Number.isFinite(time) || !Number.isFinite(error))) {
      throw new Error('The angle measurements are incomplete.');
    }

    const duration = samples.at(-1).time;
    const step = samples[1].time - samples[0].time;
    let frame = -1;
    let colors;

    function drawChart({ canvas, context: ctx, ticks }) {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;

      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * scale);
      const pixelHeight = Math.round(height * scale);
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const left = 38;
      const right = width - 18;
      const top = 9;
      const bottom = height - 23;
      const min = ticks[0];
      const max = ticks.at(-1);
      const x = time => left + time / duration * (right - left);
      const y = angle => bottom - (angle - min) / (max - min) * (bottom - top);
      const current = samples[frame];

      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = colors.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const tick of ticks) {
        ctx.strokeStyle = tick === 0 ? colors.muted : colors.line;
        ctx.beginPath();
        ctx.moveTo(left, y(tick));
        ctx.lineTo(right, y(tick));
        ctx.stroke();
        ctx.fillText(sign(tick), left - 6, y(tick));
      }
      ctx.textAlign = 'center';
      for (let tick = 0; tick <= duration; tick += width < 310 ? 10 : 5) {
        ctx.fillText(`${tick}s`, x(tick), bottom + 13);
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(left - 1, top - 1, right - left + 2, bottom - top + 2);
      ctx.clip();
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= frame; i++) {
        const { time, error } = samples[i];
        if (i === 0 || Math.abs(error - samples[i - 1].error) > 180) {
          ctx.moveTo(x(time), y(error));
        } else {
          ctx.lineTo(x(time), y(error));
        }
      }
      ctx.stroke();

      const playhead = x(current.time);
      ctx.strokeStyle = colors.muted;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(playhead, top);
      ctx.lineTo(playhead, bottom);
      ctx.stroke();
      if (current.error >= min && current.error <= max) {
        ctx.fillStyle = colors.accent;
        ctx.beginPath();
        ctx.arc(playhead, y(current.error), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function draw() {
      charts.forEach(drawChart);
    }

    function update(time = video.currentTime) {
      const next = Math.max(0, Math.min(samples.length - 1, Math.floor((time + 0.00001) / step)));
      if (next === frame) return;
      frame = next;
      const { time: sampleTime, error } = samples[frame];
      const magnitude = Math.abs(error).toFixed(2);
      const signedError = magnitude === '0.00' ? magnitude : `${error < 0 ? '−' : '+'}${magnitude}`;
      reading.textContent = `${sampleTime.toFixed(2)} s · Error ${signedError}°`;
      draw();
    }

    function updateColors() {
      const style = getComputedStyle(root);
      colors = {
        accent: style.getPropertyValue('--teal').trim(),
        line: style.getPropertyValue('--line').trim(),
        muted: style.getPropertyValue('--muted').trim()
      };
      if (frame >= 0) draw();
    }

    panel.hidden = false;
    updateColors();
    update();
    new ResizeObserver(draw).observe(panel);
    new MutationObserver(updateColors).observe(root, { attributeFilter: ['data-theme'] });

    for (const event of ['loadedmetadata', 'seeking', 'seeked', 'pause', 'ended']) {
      video.addEventListener(event, () => update());
    }
    if ('requestVideoFrameCallback' in video) {
      const syncFrame = (_, metadata) => {
        update(metadata.mediaTime);
        video.requestVideoFrameCallback(syncFrame);
      };
      video.requestVideoFrameCallback(syncFrame);
    } else {
      video.addEventListener('timeupdate', () => update());
    }
  }

  if (charts.every(chart => chart.context)) {
    startReplay().catch(() => {
      const message = document.createElement('p');
      message.textContent = 'The synchronized plots are unavailable. The video and measured angles are available below.';
      panel.replaceChildren(message);
      panel.hidden = false;
    });
  }
})();
