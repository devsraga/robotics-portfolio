#python
import math


def sysCall_init():
    global sim
    sim = require('sim')
    self.slider = sim.getObject('/base_link_respondable/base_to_slider')
    self.hinge = sim.getObject(
        '/base_link_respondable/base_to_slider/'
        'slider_link_respondable/slider_to_link11'
    )
    # Start the catch test with a 5-degree lean from upright.
    sim.setJointPosition(self.hinge, math.radians(85.0))
    self.next_log = 0.0
    self.catch_active = True


def sysCall_actuation():
    x = sim.getJointPosition(self.slider)
    v = sim.getJointVelocity(self.slider)
    angle = sim.getJointPosition(self.hinge)
    omega = sim.getJointVelocity(self.hinge)
    error = math.remainder(angle - math.pi / 2, 2 * math.pi)

    if abs(error) > math.radians(25) or abs(x) > 0.45:
        if self.catch_active:
            print('Catch ended: rod angle or slider travel exceeded the test range.')
        self.catch_active = False

    speed = 0.0
    if self.catch_active:
        acceleration = 3.6 * x + 4.8 * v - 35.0 * error - 7.3 * omega
        speed = max(-0.8, min(0.8, v + acceleration * sim.getSimulationTimeStep()))
    sim.setJointTargetVelocity(self.slider, speed)

    t = sim.getSimulationTime()
    if t >= self.next_log:
        print(f't={t:.2f} s  slider={x:+.3f} m  hinge={math.degrees(angle):+.1f} deg')
        self.next_log = t + 0.25
