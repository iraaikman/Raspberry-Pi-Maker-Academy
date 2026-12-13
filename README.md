# Maker Academy: Raspberry Pi & ESP32 (v1.0, Dec 2026)

A free, fully offline, interactive course from absolute beginner to advanced.
The whole course is one file: `dist/Maker-Academy.html`. Open it in any modern browser
(Chrome, Edge, Firefox, Safari) on any device. No internet, no account, no AI service needed.

## What is inside
- 7 levels, 36 lessons, 105 quiz questions with explanations for every wrong answer
- 9 auto-checked coding labs on a built-in virtual workbench (ESP32 MicroPython and Raspberry Pi gpiozero),
  with LEDs, a bouncing push button, a potentiometer, a logic analyzer and realistic error messages
- 14 interactive tools: pin maps, breadboard explorer, Ohm's law, LED resistor, colour code, voltage divider,
  PWM, binary, Linux terminal practice, MQTT playground, battery life, and more
- Troubleshooting decision trees, a 67-term glossary, XP, badges and a printable certificate
- Progress saves in the browser; learners can export/import a backup file

## Editing the course
Everything is plain text. Edit, then run `python3 build.py` (needs Python 3 and Node.js).

| File | What it holds |
|---|---|
| `content/l0-2.md`, `l3-4.md`, `l5-6.md` | Levels, lessons and quizzes (format below) |
| `content/glossary.txt` | `Term :: definition` per line |
| `src/labs.js` | Lab starter code, solutions and automatic checks |
| `src/trees.js` | Troubleshooting trees |
| `src/sim.js` | The Python-subset interpreter and virtual hardware |
| `src/widgets.js` | Interactive tools and diagrams |
| `src/engine.js`, `src/style.css`, `src/shell.html` | App shell, design |

Lesson format:
```
=== lesson: my-id
title: Lesson title
mins: 10
goals:
- A learning goal
---
Markdown body. Embeds: [[lab:0]]  [[fig:circuit]]  [[ohm]]  [[pinoutPi]] ...
Callouts: :::tip Title ... :::   (tip, warn, danger, info, try, hw, mistake, why, key, challenge)
Checklists inside callouts: - [ ] item
--- quiz
? Question
- Wrong answer || Why it is wrong
+ Right answer
= Explanation shown when answered correctly
```

## Testing
`test/` holds the interpreter tests (`node test/run.js test/progs.json`) and browser tests
(Playwright: `e2e.py`, `labs.py`, `flow.py`).

## Simulator scope (by design)
The workbench runs a teaching subset of Python: variables, if/elif/else, while, for/range, def, try/except,
f-strings, imports of machine/time/gpiozero. Wi-Fi, I2C sensors, displays and MQTT run on real hardware,
and lessons say so clearly.
