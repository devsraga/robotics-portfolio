#python
import math
from coppelia_gain_tuning import GainTuning, DEFAULT_GAINS
from coppelia_pid import PID_GAINS, UprightPID
from coppelia_live_plot import BalancePlot, UPRIGHT_TOLERANCE_DEG
from coppelia_settling_plot import SettlingPlot

UPRIGHT = math.pi / 2
RAIL_MARGIN = 0.50
MAX_SPEED = 1.0
MAX_ACCELERATION = 5.0
BRAKING_ACCELERATION = 3.0
# Gravity times the rod's mass and center-of-mass offset, divided by hinge inertia.
GRAVITY_RATE = 22.45
MOVING_MASS = 2.5  # Slider, hinge disk, and rod, in kg.
ROD_MASS_OFFSET = 0.15  # Rod mass times its center-of-mass offset, in kg·m.


def sysCall_init():
    global sim
    sim = require('sim')
    self.slider = sim.getObject('/base_link_respondable/base_to_slider')
    self.hinge = sim.getObject(
        '/base_link_respondable/base_to_slider/'
        'slider_link_respondable/slider_to_link11'
    )
    self.next_log = 0.0
    self.balancing = False
    self.force_control = False
    self.slider_command = None
    self.force_limit = abs(sim.getJointTargetForce(self.slider))
    sim.setObjectInt32Param(self.slider, sim.jointintparam_dynctrlmode, sim.jointdynctrl_velocity)
    ui = require('simUI')
    choice = ui.msgBox(
        ui.msgbox_type.question, ui.msgbox_buttons.yesno, 'Choose balance controller',
        'Use PID for this run?\n\nYes: PID (Kp, Ki, Kd)\nNo: existing state-feedback controller',
    )
    use_pid = choice == ui.msgbox_result.yes
    self.pid = UprightPID() if use_pid else None
    self.controller_name = 'PID' if use_pid else 'State feedback'
    self.plot = BalancePlot(ui, title=f'Pendulum performance | {self.controller_name}',
                            show_settling_button=True)
    self.settling_plot = SettlingPlot(ui)
    self.tuning = GainTuning(ui, PID_GAINS, 'PID tuning') if use_pid else GainTuning(ui)
    print(f'Balance controller: {self.controller_name}')
    ui.setEnabled(self.plot.window, 5, False)
    initial = (0.0, sim.getJointPosition(self.slider), sim.getJointPosition(self.hinge))
    self.plot.record(*initial)
    self.settling_plot.record((*initial, None, None), False)


def sysCall_actuation():
    x = sim.getJointPosition(self.slider)
    v = sim.getJointVelocity(self.slider)
    angle = sim.getJointPosition(self.hinge)
    omega = sim.getJointVelocity(self.hinge)
    error = math.remainder(angle - UPRIGHT, 2 * math.pi)

    if self.balancing:
        self.balancing = abs(error) < math.radians(25) and abs(x) < RAIL_MARGIN
    else:
        self.balancing = (
            abs(error) < math.radians(15) and abs(omega) < 1.4 and abs(x) < 0.32
        )

    dt = sim.getSimulationTimeStep()
    if self.balancing and self.pid is not None:
        acceleration = self.pid.acceleration(x, v, error, omega, dt, self.tuning.gains, MAX_ACCELERATION)
    elif self.balancing:
        position_gain, speed_gain, angle_gain, angular_speed_gain = self.tuning.gains[:4]
        acceleration = position_gain * x + speed_gain * v + angle_gain * error + angular_speed_gain * omega
    else:
        if self.pid is not None:
            self.pid.reset()
        gains = DEFAULT_GAINS if self.pid is not None else self.tuning.gains
        energy_gain, center_gain, drift_gain = gains[4:]
        height = math.sin(angle)
        energy_deficit = 1.0 - height - omega ** 2 / (2.0 * GRAVITY_RATE)
        # Time the slider acceleration to add energy on each swing.
        acceleration = energy_gain * energy_deficit * height * omega + center_gain * x + drift_gain * v

    acceleration = max(-MAX_ACCELERATION, min(MAX_ACCELERATION, acceleration))
    speed = v + acceleration * dt
    # Reduce outward speed as the slider approaches either end of the rail.
    forward_limit = math.sqrt(2.0 * BRAKING_ACCELERATION * max(0.0, RAIL_MARGIN - x))
    reverse_limit = math.sqrt(2.0 * BRAKING_ACCELERATION * max(0.0, RAIL_MARGIN + x))
    speed = max(-min(MAX_SPEED, reverse_limit), min(MAX_SPEED, forward_limit, speed))
    if self.balancing != self.force_control:
        mode = sim.jointdynctrl_force if self.balancing else sim.jointdynctrl_velocity
        sim.setObjectInt32Param(self.slider, sim.jointintparam_dynctrlmode, mode)
        self.force_control = self.balancing
        if not self.force_control:
            sim.setJointTargetForce(self.slider, self.force_limit)

    if self.force_control:
        # Compute the slider force for the requested acceleration, including rod reaction.
        acceleration = (speed - v) / dt
        sine = math.sin(angle)
        cosine = math.cos(angle)
        angular_acceleration = GRAVITY_RATE * (acceleration * sine / 9.81 - cosine)
        force = MOVING_MASS * acceleration - ROD_MASS_OFFSET * (
            sine * angular_acceleration + cosine * omega ** 2
        )
        self.slider_command = max(-self.force_limit, min(self.force_limit, force))
        sim.setJointTargetForce(self.slider, self.slider_command)
    else:
        self.slider_command = speed
        sim.setJointTargetVelocity(self.slider, speed)

    t = sim.getSimulationTime()
    if t >= self.next_log:
        phase = 'balance' if self.balancing else 'swing-up'
        print(f't={t:.2f} s  {phase}  slider={x:+.3f} m  hinge={math.degrees(angle):+.1f} deg')
        self.next_log = t + 0.25


def sysCall_sensing():
    time = sim.getSimulationTime() + sim.getSimulationTimeStep()
    sample = (
        time,
        sim.getJointPosition(self.slider),
        sim.getJointPosition(self.hinge),
        sim.getJointForce(self.slider),
        sim.getJointForce(self.hinge),
    )
    self.plot.record(*sample)
    if not self.settling_plot.ready:
        _, position, angle, _, _ = sample
        speed = sim.getJointVelocity(self.slider)
        angular_speed = sim.getJointVelocity(self.hinge)
        within_tolerance = (
            self.balancing
            and abs(math.remainder(angle - UPRIGHT, 2 * math.pi)) <= math.radians(UPRIGHT_TOLERANCE_DEG)
            and abs(position) <= 0.02
            and abs(speed) <= 0.02
            and abs(angular_speed) <= math.radians(5)
        )
        mode = 'force' if self.force_control else 'velocity'
        if self.settling_plot.record(
            sample, within_tolerance, (speed, angular_speed, mode, self.slider_command)
        ):
            self.plot.ui.setEnabled(self.plot.window, 5, True)


def performance_plot(ui):
    if ui == self.plot.window:
        return self.plot
    return self.settling_plot.figure


def togglePerformancePlot(ui, widget_id, value):
    performance_plot(ui).toggle_chart(widget_id, value != 0)


def collapsePerformancePlots(ui, widget_id):
    performance_plot(ui).toggle_collapse()


def showGainTuning(ui, widget_id):
    self.tuning.show()


def hideGainTuning(ui, widget_id):
    self.tuning.hide()


def previewGain(ui, widget_id, value):
    self.tuning.preview(widget_id, value)


def applyManualGains(ui, widget_id):
    self.tuning.apply_manual()
    if self.pid is not None:
        self.pid.reset()
    print(f't={sim.getSimulationTime():.2f} s  manual gains {self.tuning.gains}')


def useAutomaticGains(ui, widget_id):
    self.tuning.use_automatic()
    if self.pid is not None:
        self.pid.reset()
    print(f't={sim.getSimulationTime():.2f} s  automatic default gains restored')


def showSettlingPlots(ui, widget_id):
    self.settling_plot.show()


def saveSettlingPlots(ui, widget_id):
    plot_ui = self.settling_plot.ui
    try:
        path = self.settling_plot.save()
    except (ImportError, OSError, RuntimeError, ValueError) as error:
        message = f'Could not save settling plots: {error}'
        sim.addLog(sim.verbosity_errors, message)
        plot_ui.setLabelText(ui, 7, message)
        return
    if path is not None:
        print(f'Settling plots saved to {path}')
        plot_ui.setLabelText(ui, 7, f'Saved {path.name}')


def sysCall_cleanup():
    if getattr(self, 'force_control', False):
        sim.setObjectInt32Param(self.slider, sim.jointintparam_dynctrlmode, sim.jointdynctrl_velocity)
        sim.setJointTargetForce(self.slider, self.force_limit)
        sim.setJointTargetVelocity(self.slider, 0)
    if hasattr(self, 'tuning'):
        self.tuning.close()
    if hasattr(self, 'settling_plot'):
        self.settling_plot.close()
    if hasattr(self, 'plot'):
        self.plot.close()
