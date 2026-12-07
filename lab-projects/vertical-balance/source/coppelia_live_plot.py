"""Live pendulum plots rendered by CoppeliaSim's simUI plugin."""

import math

UPRIGHT_TOLERANCE_DEG = 1.0


class BalancePlot:
    def __init__(self, ui, title='Pendulum performance', show_settling_button=False, show_save_button=False):
        button = (
            '<button id="5" text="Show settling plots" on-click="showSettlingPlots" />'
            '<button text="Tune controller..." on-click="showGainTuning" />'
            if show_settling_button else ''
        )
        if show_save_button:
            button = (
                '<button id="6" text="Save plots as PNG..." on-click="saveSettlingPlots" />'
                '<label id="7" text="" />'
            )
        self.ui = ui
        self.show_upright_zoom = show_settling_button or show_save_button
        self.is_live = show_settling_button
        charts = [
            (1, 'Hinge angle', 'Gray: upright (+90 deg)'),
            (2, 'Slider position', 'Gray: rail center (0 m)'),
            (3, 'Slider force', ''),
            (4, 'Hinge torque', ''),
        ]
        if self.show_upright_zoom:
            charts.insert(0, (8, 'Upright error', 'Last 10 s | orange: ±1° target | gray: zero error'))
        self.chart_ids = tuple(plot_id for plot_id, _, _ in charts)
        self.visible_charts = {1, 8} if self.is_live else set(self.chart_ids)
        self.collapsed = False

        toggles = []
        widgets = []
        for plot_id, name, caption in charts:
            checked = 'true' if plot_id in self.visible_charts else 'false'
            toggles.append(
                f'<checkbox id="{20 + plot_id}" text="{name}" checked="{checked}" '
                'on-change="togglePerformancePlot" />'
            )
            if caption:
                widgets.append(f'<label id="{40 + plot_id}" text="{caption}" />')
            widgets.append(f'<plot id="{plot_id}" max-buffer-size="200000" cyclic-buffer="true" />')
        self.caption_ids = {plot_id for plot_id, _, caption in charts if caption}
        plot_widgets = ''.join(widgets)
        selectors = ''.join(toggles)
        self.window = ui.create(
            f'<ui title="{title}" layout="vbox" resizable="true" size="720,480">'
            f'<group layout="hbox">{selectors}</group>'
            '<button id="29" text="Collapse plots" on-click="collapsePerformancePlots" />'
            f'{plot_widgets}{button}</ui>'
        )
        self.update_visibility()
        self.series = (
            (1, 'Hinge angle', [0, 135, 72], 2),
            (1, 'Upright (+90 deg)', [120, 120, 120], 1),
            (2, 'Slider position', [36, 104, 205], 2),
            (2, 'Rail center (0 m)', [120, 120, 120], 1),
            (3, 'Slider force', [218, 104, 25], 2),
            (4, 'Hinge torque', [138, 64, 175], 2),
        )
        self.labels = (
            (1, 'Hinge angle (deg)'),
            (2, 'Slider position (m)'),
            (3, 'Slider force (N)'),
            (4, 'Hinge torque (N·m)'),
        )
        self.samples = []
        self.next_refresh = 0.0
        for plot_id, name, color, width in self.series:
            ui.addCurve(self.window, plot_id, ui.curve_type.time, name, color,
                        ui.curve_style.line, {'line_size': width})
        for plot_id, label in self.labels:
            ui.setPlotLabels(self.window, plot_id, 'Simulation time (s)', label)
            ui.setLegendVisibility(self.window, plot_id, False)
        if self.show_upright_zoom:
            ui.addCurve(self.window, 8, ui.curve_type.time, 'Upright error', [0, 135, 72],
                        ui.curve_style.line, {'line_size': 2})
            ui.addCurve(self.window, 8, ui.curve_type.time, 'Zero error', [120, 120, 120],
                        ui.curve_style.line, {'line_size': 1})
            for name in ('Upper target', 'Lower target'):
                ui.addCurve(self.window, 8, ui.curve_type.time, name, [218, 104, 25],
                            ui.curve_style.line, {'line_size': 1})
            ui.setPlotLabels(self.window, 8, 'Simulation time (s)', 'Error (deg)')
            ui.setLegendVisibility(self.window, 8, False)

    def toggle_chart(self, checkbox_id, checked):
        plot_id = checkbox_id - 20
        if checked:
            self.visible_charts.add(plot_id)
            self.collapsed = False
        else:
            self.visible_charts.discard(plot_id)
        self.update_visibility()

    def toggle_collapse(self):
        self.collapsed = not self.collapsed
        self.update_visibility()

    def update_visibility(self):
        for plot_id in self.chart_ids:
            visible = not self.collapsed and plot_id in self.visible_charts
            self.ui.setWidgetVisibility(self.window, plot_id, visible)
            if plot_id in self.caption_ids:
                self.ui.setWidgetVisibility(self.window, 40 + plot_id, visible)
        label = 'Expand plots' if self.collapsed else 'Collapse plots'
        self.ui.setButtonText(self.window, 29, label)
        visible_count = 0 if self.collapsed else len(self.visible_charts)
        height = min(820, 145 + 170 * visible_count)
        self.ui.setSize(self.window, 720, height)

    def record(self, time, slider_position, hinge_angle, slider_force=None, hinge_torque=None):
        self.samples.append((time, slider_position, hinge_angle, slider_force, hinge_torque))
        if time >= self.next_refresh:
            self.refresh()
            self.next_refresh = time + 0.10

    def refresh(self):
        if self.samples:
            self.draw_samples(self.samples)
            self.samples.clear()

    def draw_samples(self, samples):
        times, positions, angles, forces, torques = map(list, zip(*samples))
        values = ([math.degrees(angle) for angle in angles], [90.0] * len(times),
                  positions, [0.0] * len(times), forces, torques)
        for (plot_id, name, _, _), series in zip(self.series, values):
            points = [(t, value) for t, value in zip(times, series) if value is not None]
            if points:
                sample_times, measurements = map(list, zip(*points))
                self.ui.addCurveTimePoints(self.window, plot_id, name, sample_times, measurements)
        if self.show_upright_zoom:
            errors = [math.degrees(math.remainder(angle - math.pi / 2, math.tau)) for angle in angles]
            self.ui.addCurveTimePoints(self.window, 8, 'Upright error', times, errors)
            self.ui.addCurveTimePoints(self.window, 8, 'Zero error', times, [0.0] * len(times))
            for name, limit in (('Upper target', UPRIGHT_TOLERANCE_DEG),
                                ('Lower target', -UPRIGHT_TOLERANCE_DEG)):
                self.ui.addCurveTimePoints(self.window, 8, name, times, [limit] * len(times))
            end = max(10.0 if self.is_live else 0.1, times[-1])
            self.ui.setPlotRanges(self.window, 8, max(0.0, end - 10.0), end, -2.0, 2.0)
            self.ui.replot(self.window, 8)
        for plot_id, _ in self.labels:
            self.ui.rescaleAxesAll(self.window, plot_id, True, False)
            self.ui.replot(self.window, plot_id)

    def close(self):
        self.ui.destroy(self.window)
