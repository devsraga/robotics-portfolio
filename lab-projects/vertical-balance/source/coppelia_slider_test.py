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
    self.next_log = 0.0


def sysCall_actuation():
    t = sim.getSimulationTime()
    speed = 0.10 if t < 1.0 else 0.0
    sim.setJointTargetVelocity(self.slider, speed)


def sysCall_sensing():
    t = sim.getSimulationTime()
    if t >= self.next_log:
        x = sim.getJointPosition(self.slider)
        angle = math.degrees(sim.getJointPosition(self.hinge))
        print(f't={t:.2f} s  slider={x:+.3f} m  hinge={angle:+.1f} deg')
        self.next_log = t + 0.25
