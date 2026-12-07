"""Capture and optionally display a frozen startup-to-settling trace."""

import csv
from datetime import datetime
import math
from pathlib import Path

from coppelia_live_plot import BalancePlot, UPRIGHT_TOLERANCE_DEG

OUTPUT_DIR = Path(__file__).resolve().parent / 'settling_plots'


class SettlingPlot:
    HOLD_SECONDS = 2.0
    MAX_SECONDS = 30.0

    def __init__(self, ui):
        self.ui = ui
        self.samples = []
        self.commands = []
        self.in_range_since = None
        self.ready = False
        self.settled = False
        self.figure = None

    def record(self, sample, within_tolerance, command=(None, None, None, None)):
        if self.ready:
            return False
        time = sample[0]
        self.samples.append(sample)
        self.commands.append(command)
        if not within_tolerance:
            self.in_range_since = None
        elif self.in_range_since is None:
            self.in_range_since = time
        self.settled = (
            self.in_range_since is not None
            and time - self.in_range_since >= self.HOLD_SECONDS
        )
        self.ready = self.settled or time >= self.MAX_SECONDS
        return self.ready

    def show(self):
        if not self.ready:
            return
        if self.figure is None:
            end = self.samples[-1][0]
            status = 'Settled' if self.settled else 'Settling not detected'
            self.figure = BalancePlot(
                self.ui, title=f'{status} | 0 to {end:.2f} s', show_save_button=True
            )
            self.figure.draw_samples(self.samples)
        else:
            self.ui.show(self.figure.window)

    def save(self):
        filename = datetime.now().strftime('settling_%Y%m%d_%H%M%S_%f.png')
        OUTPUT_DIR.mkdir(exist_ok=True)
        selection = self.ui.fileDialog(
            self.ui.filedialog_type.save, 'Save settling plots',
            str(OUTPUT_DIR), filename, 'PNG image', 'png', False,
        )
        if not selection:
            return None

        path = (OUTPUT_DIR / Path(selection[0]).expanduser()).resolve()
        if path.suffix.lower() != '.png':
            path = path.with_suffix('.png')
        self.export_png(path)
        if not path.is_file() or path.stat().st_size == 0:
            raise OSError(f'No PNG was written to {path}')
        self.export_csv(path.with_suffix('.csv'))
        return path

    def export_csv(self, path):
        with path.open('w', newline='', encoding='utf-8') as stream:
            writer = csv.writer(stream)
            writer.writerow((
                'time_s', 'slider_position_m', 'hinge_angle_deg', 'upright_error_deg',
                'measured_slider_force_N', 'hinge_motor_torque_Nm', 'slider_velocity_m_s',
                'hinge_velocity_rad_s', 'slider_control_mode', 'target_force_N', 'target_velocity_m_s',
            ))
            for sample, command in zip(self.samples, self.commands):
                time, position, angle, force, torque = sample
                speed, angular_speed, mode, target = command
                error = math.remainder(angle - math.pi / 2, math.tau)
                writer.writerow((
                    time, position, math.degrees(angle), math.degrees(error), force, torque,
                    speed, angular_speed, mode, target if mode == 'force' else None,
                    target if mode == 'velocity' else None,
                ))

    def export_png(self, path):
        from matplotlib.backends.backend_agg import FigureCanvasAgg
        from matplotlib.figure import Figure

        time, position, angle, force, torque = zip(*self.samples)
        figure = Figure(figsize=(9, 11), layout='constrained')
        FigureCanvasAgg(figure)
        status = 'Settled' if self.settled else 'Settling not detected'
        figure.suptitle(f'{status} | 0 to {time[-1]:.2f} s')
        zoom, *axes = figure.subplots(5, 1, gridspec_kw={'height_ratios': [0.8, 1, 1, 1, 1]})
        errors = [math.degrees(math.remainder(value - math.pi / 2, math.tau)) for value in angle]
        zoom.plot(time, errors, color='#008748')
        zoom.axhline(0, color='#777777', linestyle='--')
        for limit in (-UPRIGHT_TOLERANCE_DEG, UPRIGHT_TOLERANCE_DEG):
            zoom.axhline(limit, color='#da6819', linestyle=':')
        zoom.set_ylabel('Upright error (deg)')
        zoom.set_xlim(max(0.0, time[-1] - 10.0), time[-1])
        zoom.set_ylim(-2, 2)
        zoom.grid(alpha=0.25)
        for axis in axes[1:]:
            axis.sharex(axes[0])
        measurements = (
            ('Hinge angle (deg)', [math.degrees(value) for value in angle], '#008748', 90),
            ('Slider position (m)', position, '#2468cd', 0),
            ('Slider force (N)', force, '#da6819', None),
            ('Hinge torque (N·m)', torque, '#8a40af', None),
        )
        for axis, (label, values, color, reference) in zip(axes, measurements):
            axis.plot(time, values, color=color)
            axis.set_ylabel(label)
            axis.grid(alpha=0.25)
            if reference is not None:
                axis.axhline(reference, color='#777777', linestyle='--')
        axes[-1].set_xlabel('Simulation time (s)')
        axes[-1].set_xlim(0, time[-1])
        figure.savefig(path, dpi=160)

    def close(self):
        if self.figure is not None:
            self.figure.close()
