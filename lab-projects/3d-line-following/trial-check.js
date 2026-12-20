(() => {
  "use strict";

  const header = "time_s,sensor_error_mm,left_target_rad_s,left_measured_rad_s,right_target_rad_s,right_measured_rad_s,sensor_mask,state,speed_m_s,steering_gain,dark_threshold";
  const windowSeconds = 45;
  const settings = new Map([
    ["0.21,36,0.38", "B1 or B2"], ["0.21,24,0.38", "G24"],
    ["0.21,48,0.38", "G48"], ["0.26,36,0.38", "S26"],
  ]);

  function maskOffset(mask) {
    let sum = 0;
    let count = 0;
    for (let i = 0; i < 5; i++) {
      if (mask[i] === "1") {
        sum += 60 - 30 * i;
        count++;
      }
    }
    return count ? sum / count : null;
  }

  // The kit exports a fixed header and unquoted decimal fields. Keep masks as text.
  function analyse(text) {
    const lines = text.replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);
    if (lines[0] !== header || lines.length < 2) {
      throw new Error("Choose the original eleven-column CSV with at least one sample.");
    }

    const warnings = new Set();
    const masks = new Map();
    let previous = 0, samples = 0, valid = 0, squared = 0, search = 0, stopped = 0;
    let tuning, changed = false, lossStart = 0, direction = 1, response = false;

    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].split(",");
      const mask = row[6], state = row[7];
      const fail = reason => { throw new Error(`Row ${i + 1} · ${reason}`); };
      if (row.length !== 11) fail("Expected eleven columns. Check the original export.");
      if (!/^[01]{5}$/.test(mask)) fail("Keep all five mask digits, including leading zeros.");
      if (!["track", "search", "stopped"].includes(state)) fail("Unknown controller state.");
      for (const k of [0, 1, 2, 3, 4, 5, 8, 9, 10]) {
        if (k === 1 && row[k] === "") continue;
        if (!/^-?\d+(?:\.\d+)?$/.test(row[k]) || Math.abs(Number(row[k])) > 1000000) {
          fail(`Check the number in column ${k + 1}.`);
        }
        row[k] = Number(row[k]);
      }

      const [time, logged, left, measuredL, right, measuredR, , , speed, gain, threshold] = row;
      if (time <= previous) fail("Simulation time must be positive and strictly increasing.");
      if (time > windowSeconds) {
        previous = time;
        continue;
      }
      if (Math.abs(time - (samples + 1) * 0.05) > 0.0010001) {
        warnings.add("Check for missing samples or a simulation step other than 0.050 s.");
      }
      const current = [speed, gain, threshold];
      if (!tuning) tuning = current;
      if (current.some((value, j) => tuning[j] !== value)) changed = true;

      samples++;
      masks.set(mask, (masks.get(mask) || 0) + 1);
      const offset = maskOffset(mask);
      let forward = 0, yaw = 0;
      if (offset === null) {
        if (state === "track" || logged !== "") fail("00000 needs a blank error and search or stopped state.");
        if (state === "search") search++;
        else stopped++;
        const lostFor = time - lossStart;
        if ((state === "search" && lostFor > 1.401) || (state === "stopped" && lostFor < 1.399)) {
          warnings.add("Check the 1.4 s search interval before the rover stops.");
        }
        if (state === "search") yaw = direction * 0.8;
      } else {
        if (state !== "track" || logged === "" || Math.abs(offset - logged) > 0.0051) {
          fail("The mask, offset and tracking state disagree. Check the original export.");
        }
        lossStart = time;
        if (offset !== 0) {
          direction = Math.sign(offset);
          if (direction * (measuredR - measuredL) > 0.01) response = true;
        }
        valid++;
        squared += offset * offset;
        yaw = Math.max(-2.4, Math.min(2.4, gain * offset / 1000));
        forward = speed * (1 - 0.38 * Math.abs(yaw) / 2.4);
      }
      // Reproduce the kit's differential-drive target speeds and wheel limit.
      const targetL = (forward - yaw * 0.123) / 0.054;
      const targetR = (forward + yaw * 0.123) / 0.054;
      const scale = Math.max(1, Math.abs(targetL) / 12, Math.abs(targetR) / 12);
      if (Math.abs(left - targetL / scale) > 0.0001 || Math.abs(right - targetR / scale) > 0.0001) {
        warnings.add("Wheel targets differ from the supplied controller. Check the scene and tuning.");
      }
      previous = time;
    }

    if (!samples) throw new Error("No samples in the first 45 simulated seconds.");
    if (samples * 0.05 < 44 || previous < 44) warnings.add("This run has fewer samples than expected. Aim for 45 s at a 0.050 s step.");
    if (masks.size < 2 || !response) warnings.add("Check for changing sensor masks and a measured wheel response on turns.");
    if (masks.has("11111")) warnings.add("An all-dark mask can mimic a centred reading.");
    const trial = changed ? null : settings.get(tuning.join(","));
    if (changed) warnings.add("Tuning changed during the run. Repeat with fixed settings.");
    else if (!trial) warnings.add("These settings differ from the five comparison runs.");

    return {
      trial, tuning, changed, duration: previous, samples, valid, search, stopped, warnings,
      rms: valid ? Math.sqrt(squared / valid) : null,
      loss: 100 * (search + stopped) / samples,
      mask: [...masks].sort((a, b) => b[1] - a[1])[0][0],
    };
  }

  function add(parent, tag, text, className) {
    const element = document.createElement(tag);
    if (text != null) element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  function show(card, label, run) {
    const [speed, gain, threshold] = run.tuning;
    add(card, "h3", `${label} · ${run.trial || "Other settings"}`);
    add(card, "p", `${run.changed ? "Initial settings · " : ""}${speed} m/s · Gain ${gain} · Threshold ${threshold}`);
    const metrics = add(card, "dl", null, "trial-metrics");
    for (const [title, value] of [
      ["Recorded", `${run.duration.toFixed(2)} s`],
      ["RMS offset", run.rms === null ? "No detections" : `${run.rms.toFixed(2)} mm`],
      ["Line loss", `${run.loss.toFixed(2)}%`],
      ["Top mask", run.mask],
    ]) {
      const pair = add(metrics, "div");
      add(pair, "dt", title);
      add(pair, "dd", value);
    }
    add(card, "p", `${run.samples} samples analysed · ${run.valid} tracking · ${run.search} searching · ${run.stopped} stopped`);
    for (const warning of run.warnings) add(card, "p", warning, "trial-warning");
  }

  const controls = document.getElementById("trial-controls");
  const input = document.getElementById("trial-files");
  const choose = document.getElementById("trial-choose");
  const clear = document.getElementById("trial-clear");
  const status = document.getElementById("trial-status");
  const results = document.getElementById("trial-results");
  let selection = 0;

  function reset() {
    selection++;
    input.value = "";
    results.replaceChildren();
    status.textContent = "";
    clear.hidden = true;
  }

  choose.addEventListener("click", () => input.click());
  clear.addEventListener("click", () => {
    reset();
    choose.focus();
    status.textContent = "Preview cleared.";
  });
  window.addEventListener("pagehide", reset);

  input.addEventListener("change", async () => {
    const files = Array.from(input.files);
    if (!files.length) return;
    reset();
    if (files.length > 5) {
      status.textContent = "Select up to five files at a time.";
      return;
    }
    const current = selection;
    clear.hidden = false;
    status.textContent = "Checking files on this device…";
    let shown = 0;
    for (const [index, file] of files.entries()) {
      const card = document.createElement("article");
      card.className = "text-panel";
      const label = `File ${index + 1}`;
      try {
        if (!/\.csv$/i.test(file.name) || file.size > 2 * 1024 * 1024) {
          throw new Error("Choose a CSV file up to 2 MiB.");
        }
        const text = await file.text();
        if (selection !== current) return;
        show(card, label, analyse(text));
        shown++;
      } catch (error) {
        if (selection !== current) return;
        add(card, "h3", `${label} · Check the file`);
        add(card, "p", error instanceof DOMException ? "Could not read this file. Select a local copy." : error.message, "trial-warning");
      }
      results.append(card);
    }
    status.textContent = `Previewed ${shown} of ${files.length} in selection order. ${shown < files.length ? "Check the file messages below." : "Nothing submitted."}`;
  });
  controls.hidden = false;
})();
