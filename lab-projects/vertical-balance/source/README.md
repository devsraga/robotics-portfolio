# Vertical Balance in CoppeliaSim

This cart–pole lab uses one motorized slider to swing a passive rod up. Students can compare the upright state-feedback and PID controllers and analyze the results. Open the [project page](https://devsraga.github.io/robotics-portfolio/lab-projects/vertical-balance/) for the teaching manual, plots, and exercises.

## Run the scene

1. Keep the scene and Python modules together in this directory. Use CoppeliaSim 4.10 and Python. The reference Python environment used Python 3.14.2.
2. Create the virtual environment beside the scene and install the pinned requirements.

   On macOS or Linux:

   ```sh
   python3 -m venv .coppelia-venv
   .coppelia-venv/bin/python -m pip install -r requirements.txt
   ```

   On Windows:

   ```powershell
   py -m venv .coppelia-venv
   .\.coppelia-venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

3. Open `verticle_balance_machine.ttt` in CoppeliaSim. Its Python loader checks for the project virtual environment next to the scene. When the folder is absent, it uses the simulator's configured Python interpreter.
4. Use Bullet 2.78 with a 0.05 s simulation time step. Begin with the slider at 0 m and the rod at 0°. Press **Play** and choose **Yes** for PID or **No** for state feedback.
5. Use **Tune controller** to adjust gains. When the snapshot is available, open **Show settling plots** and export PNG and CSV. Record the controller name and gains alongside the output.

## Files

- `coppelia_balance.py` runs swing-up and switches to the chosen upright controller. The `coppelia_pid.py`, `coppelia_gain_tuning.py`, `coppelia_live_plot.py`, and `coppelia_settling_plot.py` modules support the controller and plots.
- In a copy of the scene, change the loader's `include coppelia_balance` line to `include coppelia_slider_test` for the direction test or `include coppelia_balance_85deg` for the near-upright exercise. Stop the simulation before changing controllers.
- `urdf/Verticle_balance.urdf` defines the current rig. `urdf/Verticle_balance_original.urdf` is the earlier rail-only model. The Lua importer configures a newly imported rig.
- In the kit's `data/` directory, Run A is the 12:25:08 capture and Run B is the 13:11:08 capture on 6 December 2026. The CSVs record motor mode but do not encode controller choice or gain settings.
