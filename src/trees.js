/* Troubleshooting decision trees. Text supports the course's markdown-lite. */
window.TREES = {
  led: {
    icon: '💡', title: 'My LED will not light',
    nodes: {
      start: { q: 'Does the LED light if you connect it (with its resistor) between **3.3 V and GND** directly, with no code involved?', o: [['Yes, it lights', 'code'], ['No, it stays dark', 'hw']] },
      hw: { q: 'Flip the LED around. Does it light now?', o: [['Yes', 'flip'], ['No', 'bb']] },
      flip: { fix: 'The LED was backwards. The **long leg (anode)** goes towards the positive side, the **short leg (cathode)** towards GND.' },
      bb: { q: 'Are both LED legs in **different** breadboard columns, and is the resistor actually connected in series (sharing a column with one LED leg)?', o: [['Not sure / no', 'cols'], ['Yes', 'parts']] },
      cols: { fix: 'Each 5-hole column is one connection. If both LED legs share a column, the LED is shorted out. Use the **Breadboard explorer** in Tools to check, then rebuild with each leg in its own column.' },
      parts: { fix: 'Swap in a new LED and check the resistor value with a multimeter (a 220 kΩ resistor looks a lot like a 220 Ω one: red-red-**yellow** vs red-red-**brown**). Also check that your breadboard\'s power rail is not split in the middle.' },
      code: { q: 'Does your code use the **same GPIO number** as the pin you wired to? (On a Pi, `LED(17)` is physical pin **11**, not 17.)', o: [['I am not sure', 'pinmap'], ['Yes, they match', 'mode']] },
      pinmap: { fix: 'Open **Tools → Pi GPIO header map** or **ESP32 pin picker** and confirm the wire is on the GPIO number your code uses. Board labels like D4, G4 or IO4 all mean GPIO4.' },
      mode: { q: 'Is the program actually running? Do you see output or errors in the console/terminal?', o: [['There is an error', 'err'], ['It runs, no errors', 'out']] },
      err: { fix: 'Read the **last line** of the error first: it names the problem (NameError = a typo or missing import, IndentationError = spacing). On ESP32, `Pin(n, Pin.OUT)` must come before `.on()`. On Pi, "pin already in use" means another program or line claimed that pin.' },
      out: { fix: 'Check that the pin is set as an **output** (`Pin(n, Pin.OUT)` / `LED(n)`), that you did not use an input-only pin (ESP32 GPIO34–39), and that the LED\'s other side goes to **GND**, not to 3.3 V.' },
    },
  },
  esp: {
    icon: '🔌', title: 'My computer cannot see the ESP32',
    nodes: {
      start: { q: 'Does any light come on when you plug the board in?', o: [['Yes', 'cable'], ['No', 'power']] },
      power: { fix: 'Try another USB port and another cable. If nothing ever lights, the board may be faulty, or (rarely) it may have no power LED. Check for heat or a burning smell, and unplug immediately if you find either.' },
      cable: { q: 'Have you used this exact cable to transfer **data** before (e.g. files from a phone)?', o: [['No / not sure', 'charge'], ['Yes, it carries data', 'driver']] },
      charge: { fix: 'Many USB cables are **charge-only** and have no data wires. Swap to a cable you know transfers data. This fixes the majority of "board not detected" problems.' },
      driver: { q: 'Which operating system are you on?', o: [['Windows', 'win'], ['Mac', 'mac'], ['Linux / Raspberry Pi', 'linux']] },
      win: { fix: 'Open **Device Manager → Ports (COM & LPT)**. If the board shows with a yellow warning, install the driver for its USB chip: **Silicon Labs CP210x** or **WCH CH340** (read the small chip near the USB socket). Then pick the new COM port in Thonny.' },
      mac: { fix: 'Recent macOS versions include drivers for CP210x and CH340 chips. Look for a port like `/dev/cu.usbserial-…` or `/dev/cu.SLAB_USBtoUART` in Thonny. If none appears, try a different cable and port, and install the chip maker\'s driver only if needed.' },
      linux: { fix: 'Run `ls /dev/ttyUSB* /dev/ttyACM*` to find the port. If you get "permission denied", add yourself to the dialout group: `sudo usermod -aG dialout $USER`, then log out and back in.' },
    },
  },
  flash: {
    icon: '⚙️', title: 'Flashing or uploading fails',
    nodes: {
      start: { q: 'What do you see?', o: [['Stuck on "Connecting..."', 'boot'], ['"Port busy" / access denied', 'busy'], ['It flashes, but then nothing works', 'variant']] },
      boot: { fix: 'Hold the **BOOT** button, start the flash, and release BOOT when the progress percentage appears. Also check that nothing is wired to GPIO0, GPIO2 or GPIO12 that pulls them the wrong way during boot.' },
      busy: { fix: 'Only one program can use the serial port. Close other serial monitors (Arduino IDE, another Thonny window, screen/minicom), then try again.' },
      variant: { fix: 'Make sure the firmware matches your chip: **ESP32** vs **ESP32-S3**, **C3** or **C6** need different files. In Thonny\'s installer, choose the matching family and variant. If the board then shows `>>>` in the Shell, it worked.' },
    },
  },
  pi: {
    icon: '🍓', title: 'My Raspberry Pi will not boot or crashes',
    nodes: {
      start: { q: 'Look at the board\'s LEDs after plugging in power. What happens?', o: [['Red LED on, green/activity LED never flashes', 'sd'], ['Boots, but crashes or reboots randomly', 'psu'], ['Boots, but I cannot connect by SSH', 'ssh']] },
      sd: { fix: 'The Pi cannot read a bootable SD card. Re-write the card with **Raspberry Pi Imager** (choose the correct Pi model), make sure it is fully inserted, and try a different, quality card if it still fails.' },
      psu: { fix: 'This is almost always **power**. Use the official supply for your model (Pi 5: 27 W USB-C). Look for a lightning-bolt or low-voltage warning on screen, or run `vcgencmd get_throttled` (anything other than `throttled=0x0` means power or heat problems).' },
      ssh: { q: 'Can your computer find the Pi on the network? Try `ping raspberrypi.local` (or your hostname).', o: [['No reply', 'net'], ['It replies', 'auth']] },
      net: { fix: 'Wait 2–3 minutes after the first boot. Check your router\'s device list for the Pi\'s IP address and SSH to that instead. If the Pi is not on the list, re-run Imager and re-check the Wi-Fi name, password and country settings.' },
      auth: { fix: 'Make sure SSH was enabled in Imager, and use the **username you set** (there is no default `pi` user on current Raspberry Pi OS): `ssh yourname@raspberrypi.local`.' },
    },
  },
};
