"""Three-gain PID for the upright phase of the cart-pole experiment."""

import math

PID_GAINS = (
    ('Kp | angle error', 26.0),
    ('Ki | accumulated error', 0.8),
    ('Kd | angular velocity', 5.0),
)

# Fixed rail-centering feedback. These terms are shared by all PID presets.
POSITION_GAIN = 1.0
VELOCITY_GAIN = 2.0
INTEGRAL_MEMORY_SECONDS = 4.0
INTEGRAL_LIMIT = 0.25


class UprightPID:
    def __init__(self):
        self.reset()

    def reset(self):
        self.integral = 0.0

    def acceleration(self, position, velocity, error, angular_velocity, dt, gains, limit):
        kp, ki, kd = gains
        # Positive angle error requires negative slider acceleration near upright.
        base = POSITION_GAIN * position + VELOCITY_GAIN * velocity - kp * error - kd * angular_velocity
        leaked = self.integral * math.exp(-dt / INTEGRAL_MEMORY_SECONDS)
        candidate = max(-INTEGRAL_LIMIT, min(INTEGRAL_LIMIT, leaked + error * dt))
        # Pause integration when it would drive the acceleration further into saturation.
        command = base - ki * candidate
        if ki == 0:
            self.integral = 0.0
        elif abs(command) <= limit or command * (candidate - leaked) >= 0:
            self.integral = candidate
        else:
            self.integral = leaked
        return base - ki * self.integral
