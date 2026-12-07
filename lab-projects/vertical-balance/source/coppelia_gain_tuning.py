"""Optional CoppeliaSim panel for tuning the swing-up and balance gains."""

BALANCE_GAINS = (
    ('Slider position', 3.3),
    ('Slider velocity', 5.3),
    ('Hinge angle error', -45.0),
    ('Hinge angular velocity', -12.0),
)
SWING_GAINS = (
    ('Energy correction', 18.0),
    ('Slider position', -2.0),
    ('Slider velocity', -1.0),
)
FIELDS = BALANCE_GAINS + SWING_GAINS
DEFAULT_GAINS = tuple(value for _, value in FIELDS)
FIRST_SLIDER = 10
FIRST_VALUE = 20
STATUS = 30
GAIN_SCALE = 10


class GainTuning:
    def __init__(self, ui, fields=FIELDS, title='State-feedback tuning'):
        self.ui = ui
        self.window = None
        self.fields = fields
        self.defaults = tuple(value for _, value in fields)
        self.gains = self.defaults
        self.title = title
        self.mode = 'automatic'

    def show(self):
        if self.window is None:
            rows = []
            for i, (label, default) in enumerate(self.fields):
                if self.fields is FIELDS and i == 0:
                    rows.append('<label text="Balance gains" /><label text="" /><label text="" />')
                elif self.fields is FIELDS and i == len(BALANCE_GAINS):
                    rows.append('<label text="Swing-up gains" /><label text="" /><label text="" />')
                limit = round(2 * default * GAIN_SCALE)
                low, high = sorted((0, limit))
                rows.append(
                    f'<label text="{label}" />'
                    f'<hslider id="{FIRST_SLIDER + i}" minimum="{low}" maximum="{high}" '
                    'on-change="previewGain" />'
                    f'<label id="{FIRST_VALUE + i}" text="{default:05.1f}" />'
                )
            fields = '<br />'.join(rows)
            self.window = self.ui.create(
                f'<ui title="{self.title}" layout="vbox" resizable="true" size="560,380">'
                f'<group layout="grid">{fields}</group>'
                '<button text="Apply manual gains" on-click="applyManualGains" />'
                '<button text="Automatic (default gains)" on-click="useAutomaticGains" />'
                '<button text="Hide tuning" on-click="hideGainTuning" />'
                f'<label id="{STATUS}" text="Automatic defaults active" />'
                '</ui>'
            )
            self.show_values()
        self.ui.show(self.window)

    def show_values(self):
        for i, value in enumerate(self.gains):
            self.ui.setSliderValue(self.window, FIRST_SLIDER + i, round(value * GAIN_SCALE))
            self.ui.setLabelText(self.window, FIRST_VALUE + i, f'{value:.1f}')

    def preview(self, slider_id, slider_value):
        value_id = FIRST_VALUE + slider_id - FIRST_SLIDER
        self.ui.setLabelText(self.window, value_id, f'{slider_value / GAIN_SCALE:.1f}')
        self.ui.setLabelText(self.window, STATUS, 'Pending changes. Click Apply manual gains.')

    def apply_manual(self):
        self.gains = tuple(
            self.ui.getSliderValue(self.window, FIRST_SLIDER + i) / GAIN_SCALE
            for i in range(len(self.fields))
        )
        self.mode = 'manual'
        self.ui.setLabelText(self.window, STATUS, 'Manual gains active')

    def use_automatic(self):
        self.gains = self.defaults
        self.mode = 'automatic'
        self.show_values()
        self.ui.setLabelText(self.window, STATUS, 'Automatic defaults active')

    def hide(self):
        self.ui.hide(self.window)

    def close(self):
        if self.window is not None:
            self.ui.destroy(self.window)
