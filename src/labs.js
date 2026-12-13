/* Lab definitions: starter code, solutions and automatic checks */
window.LABS = {
  'blink': [{
    board: 'esp32',
    goal: 'Make the on-board LED (GPIO2) blink twice as fast: on for 0.5 s, off for 0.5 s. Edit the code, press ▶ Run and watch for a few seconds.',
    starter: `from machine import Pin   # the Pin class controls GPIO pins
import time               # sleep() pauses the program

led = Pin(2, Pin.OUT)     # GPIO2 as an output (the on-board LED)

while True:               # repeat forever
    led.on()              # LED on
    time.sleep(1)         # wait 1 second
    led.off()             # LED off
    time.sleep(1)
`,
    solution: `from machine import Pin
import time

led = Pin(2, Pin.OUT)

while True:
    led.on()
    time.sleep(0.5)
    led.off()
    time.sleep(0.5)
`,
    check: (a) => { const iv = a.intervals(2); return a.onCount(2) >= 3 && iv.length >= 4 && iv.slice(-4).every((x) => x > 350 && x < 700); },
    checkHint: 'Each on and each off should last about half a second: time.sleep(0.5).',
    success: 'You changed what real hardware does by editing code.',
  }],

  'loops-timing': [{
    board: 'esp32',
    goal: 'Finish the traffic light: green (2 s) → yellow (1 s) → red (2 s), repeating. Only one light may be on at a time.',
    starter: `from machine import Pin
import time

red = Pin(4, Pin.OUT)
yellow = Pin(19, Pin.OUT)
green = Pin(18, Pin.OUT)

def all_off():
    red.off()
    yellow.off()
    green.off()

while True:
    all_off()
    green.on()
    print("GO")
    time.sleep(2)
    # TODO: yellow on for 1 second (print "SLOW")
    # TODO: red on for 2 seconds (print "STOP")
`,
    solution: `from machine import Pin
import time

red = Pin(4, Pin.OUT)
yellow = Pin(19, Pin.OUT)
green = Pin(18, Pin.OUT)

def all_off():
    red.off()
    yellow.off()
    green.off()

def show(light, seconds, message):
    all_off()
    light.on()
    print(message)
    time.sleep(seconds)

while True:
    show(green, 2, "GO")
    show(yellow, 1, "SLOW")
    show(red, 2, "STOP")
`,
    check: (a) => a.risingSeq().join(',').includes('18,19,4,18'),
    checkHint: 'The order must be green → yellow → red → green. Call all_off() before turning each light on.',
    success: 'Functions plus a loop: the backbone of every embedded program.',
  }],

  'buttons': [{
    board: 'esp32',
    goal: 'Run the program, then press and hold the red push button a few times. The red LED should follow your finger.',
    starter: `from machine import Pin
import time

led = Pin(4, Pin.OUT)
button = Pin(14, Pin.IN, Pin.PULL_UP)   # button wired to GND

while True:
    if button.value() == 0:     # 0 means pressed (active-low)
        led.on()
    else:
        led.off()
    time.sleep_ms(10)
`,
    check: (a) => a.followsButton(4),
    checkHint: 'Press and release the button at least twice while the program runs.',
    success: 'Input → decision → output. That is the loop inside every gadget you own.',
  }, {
    board: 'esp32',
    goal: 'Make each press toggle the LED exactly once. Run this naive version first and press a few times: notice the LED sometimes ignores you. Fix it with debouncing, then press at least 3 times.',
    starter: `from machine import Pin
import time

led = Pin(4, Pin.OUT)
button = Pin(14, Pin.IN, Pin.PULL_UP)

last = 1
while True:
    now = button.value()
    if last == 1 and now == 0:       # a HIGH -> LOW edge: "pressed"
        led.value(not led.value())   # toggle
    last = now
    time.sleep_ms(1)                 # fast polling sees every bounce
`,
    solution: `from machine import Pin
import time

led = Pin(4, Pin.OUT)
button = Pin(14, Pin.IN, Pin.PULL_UP)

while True:
    if button.value() == 0:          # pressed
        led.value(not led.value())   # toggle once
        time.sleep_ms(50)            # let the press bounce die away
        while button.value() == 0:   # wait for release
            time.sleep_ms(5)
        time.sleep_ms(50)            # let the release bounce die away
    time.sleep_ms(5)
`,
    check: (a) => a.presses() >= 3 && a.changes(4) === a.presses(),
    checkHint: 'The LED must change exactly once per press. Wait after the press, wait for the release, then wait again.',
    success: 'You beat switch bounce: a problem that trips up professionals too.',
  }],

  'pwm': [{
    board: 'esp32',
    goal: 'Make the green LED (GPIO18) "breathe": fade smoothly up AND back down, forever. The fade-up is done; add the fade-down.',
    starter: `from machine import Pin, PWM
import time

led = PWM(Pin(18), freq=1000)

while True:
    for d in range(0, 65536, 2048):   # fade up
        led.duty_u16(d)
        time.sleep_ms(15)
    # TODO: fade back down (hint: a negative step)
`,
    solution: `from machine import Pin, PWM
import time

led = PWM(Pin(18), freq=1000)

while True:
    for d in range(0, 65536, 2048):        # fade up
        led.duty_u16(d)
        time.sleep_ms(15)
    for d in range(65535, -1, -2048):      # fade down
        led.duty_u16(d)
        time.sleep_ms(15)
`,
    check: (a) => { const v = a.values(18); let down = 0; for (let i = 1; i < v.length; i++) if (v[i] < v[i - 1] && v[i - 1] - v[i] < 0.2) down++; return Math.max(0, ...v) > 0.9 && down >= 8; },
    checkHint: 'After reaching full brightness, the LED must fade back towards off: range(65535, -1, -2048).',
    success: 'This is exactly how "breathing" status lights on laptops and routers work.',
  }],

  'analog-input': [{
    board: 'esp32',
    goal: 'Make the potentiometer control the red LED\'s brightness (GPIO4). Run it, then drag the potentiometer slider.',
    starter: `from machine import Pin, ADC, PWM
import time

pot = ADC(Pin(34))
pot.atten(ADC.ATTN_11DB)
led = PWM(Pin(4), freq=1000)

while True:
    value = pot.read_u16()          # 0 to 65535
    percent = value * 100 // 65535
    print(f"Pot: {value:5d}  ({percent}%)")
    # TODO: set the LED's duty cycle from the pot value
    time.sleep_ms(200)
`,
    solution: `from machine import Pin, ADC, PWM
import time

pot = ADC(Pin(34))
pot.atten(ADC.ATTN_11DB)
led = PWM(Pin(4), freq=1000)

while True:
    value = pot.read_u16()
    led.duty_u16(value)             # same 0-65535 range: no maths needed
    print(f"Pot: {value:5d}  ({value * 100 // 65535}%)")
    time.sleep_ms(200)
`,
    check: (a) => a.levels(4).length >= 4,
    checkHint: 'Use led.duty_u16(value) inside the loop, and move the potentiometer while it runs.',
    success: 'Analog in, analog-ish out. Dimmers, volume knobs and throttles all work like this.',
  }],

  'gpiozero': [{
    board: 'pi',
    goal: 'Run it and press the button a few times: the red LED follows. Challenge: add a green LED (GPIO27) that turns on when the button is released.',
    starter: `from gpiozero import LED, Button
from signal import pause

led = LED(17)
button = Button(26)

button.when_pressed = led.on
button.when_released = led.off

pause()
`,
    check: (a) => a.followsButton(17),
    checkHint: 'Press and release the button at least twice while the program runs.',
    success: 'Event-driven code: no loop, no polling, instant response.',
  }, {
    board: 'pi',
    goal: 'The MCP3008 reads the potentiometer on channel 0. Make it set the yellow PWMLED\'s brightness (GPIO22). Run it and drag the slider.',
    starter: `from gpiozero import PWMLED, MCP3008
from time import sleep

pot = MCP3008(channel=0)
led = PWMLED(22)

while True:
    print(f"Pot: {pot.value:.2f}")
    # TODO: make the LED brightness follow the pot
    sleep(0.2)
`,
    solution: `from gpiozero import PWMLED, MCP3008
from time import sleep

pot = MCP3008(channel=0)
led = PWMLED(22)

while True:
    led.value = pot.value           # both are 0.0 to 1.0
    print(f"Pot: {pot.value:.2f}")
    sleep(0.2)
`,
    check: (a) => a.levels(22).length >= 4,
    checkHint: 'Assign led.value = pot.value inside the loop, then move the slider.',
    success: 'Same idea as the ESP32, different library. You can now work on both platforms.',
  }],

  'interrupts-async': [{
    board: 'esp32',
    goal: 'Run the naive counter and press the button once: it counts several "presses". Fix the handler so the count matches your real presses. Then press at least 3 times.',
    starter: `from machine import Pin
import time

presses = 0
def on_press(pin):
    global presses
    presses += 1

button = Pin(14, Pin.IN, Pin.PULL_UP)
button.irq(trigger=Pin.IRQ_FALLING, handler=on_press)

shown = 0
while True:
    if presses != shown:
        shown = presses
        print("Presses:", shown)
    time.sleep_ms(50)
`,
    solution: `from machine import Pin
import time

presses = 0
last_ms = 0
def on_edge(pin):
    global presses, last_ms
    now = time.ticks_ms()
    if time.ticks_diff(now, last_ms) > 50 and pin.value() == 0:
        presses += 1
    last_ms = now

button = Pin(14, Pin.IN, Pin.PULL_UP)
button.irq(trigger=Pin.IRQ_FALLING | Pin.IRQ_RISING, handler=on_edge)

shown = 0
while True:
    if presses != shown:
        shown = presses
        print("Presses:", shown)
    time.sleep_ms(50)
`,
    check: (a) => a.presses() >= 3 && a.lastNumberPrinted() === a.presses(),
    checkHint: 'The last printed count must equal the number of times you pressed. Listen to both edges and ignore edges that come too soon after another.',
    success: 'Interrupt-driven and bounce-proof. Production-grade input handling.',
  }],
};
