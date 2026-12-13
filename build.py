#!/usr/bin/env python3
"""Build the single-file offline course: dist/Maker-Academy.html"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).parent
SRC, CONTENT, DIST = ROOT / 'src', ROOT / 'content', ROOT / 'dist'


def parse_course(files):
    levels, lv, lesson, mode = [], None, None, None
    for f in files:
        for raw in (CONTENT / f).read_text(encoding='utf-8').split('\n'):
            line = raw.rstrip('\n')
            if line.strip() == '### level':
                lv = {'lessons': []}; levels.append(lv); lesson = None; mode = 'lvhead'; continue
            m = re.match(r'^=== lesson:\s*(\S+)', line)
            if m:
                lesson = {'id': m.group(1), 'goals': [], 'body': '', 'quiz': []}; lv['lessons'].append(lesson); mode = 'lhead'; continue
            if mode == 'lvhead':
                m = re.match(r'^(\w+):\s*(.*)$', line)
                if m: lv[m.group(1)] = m.group(2).strip()
                continue
            if mode == 'lhead':
                if line.strip() == '---': mode = 'body'; continue
                if line.startswith('- '): lesson['goals'].append(line[2:].strip()); continue
                m = re.match(r'^(\w+):\s*(.*)$', line)
                if m:
                    k, v = m.group(1), m.group(2).strip().strip('"')
                    if k == 'mins': v = int(v)
                    if k != 'goals': lesson[k] = v
                continue
            if mode == 'body':
                if line.strip() == '--- quiz': mode = 'quiz'; continue
                lesson['body'] += line + '\n'; continue
            if mode == 'quiz':
                if line.startswith('? '): lesson['quiz'].append({'q': line[2:].strip(), 'o': [], 'x': [], 'a': None, 'e': ''})
                elif line[:2] in ('+ ', '- '):
                    q = lesson['quiz'][-1]; parts = line[2:].split('||')
                    if line[0] == '+': q['a'] = len(q['o'])
                    q['o'].append(parts[0].strip()); q['x'].append(parts[1].strip() if len(parts) > 1 else '')
                elif line.startswith('= '): lesson['quiz'][-1]['e'] = line[2:].strip()
    return levels


def main():
    levels = parse_course(['l0-2.md', 'l3-4.md', 'l5-6.md'])
    gloss = []
    for l in (CONTENT / 'glossary.txt').read_text(encoding='utf-8').splitlines():
        if '::' in l:
            t, d = l.split('::', 1); gloss.append([t.strip(), d.strip()])
    gloss.sort(key=lambda x: x[0].lower())
    labs_src = (SRC / 'labs.js').read_text(encoding='utf-8')
    import subprocess
    lab_ids = json.loads(subprocess.check_output(['node', '-e', "global.window={}; require('./src/labs.js'); const o={}; for (const k in window.LABS) o[k]=window.LABS[k].length; console.log(JSON.stringify(o))"], cwd=ROOT))
    # validation
    errors, n_lessons, n_q = [], 0, 0
    for li, lv in enumerate(levels):
        for k in ('title', 'blurb', 'color', 'badge'):
            if k not in lv: errors.append(f'level {li} missing {k}')
        for l in lv['lessons']:
            n_lessons += 1
            for k in ('title', 'mins'):
                if k not in l: errors.append(f"{l['id']} missing {k}")
            for q in l['quiz']:
                n_q += 1
                if q['a'] is None: errors.append(f"{l['id']}: quiz without a correct answer: {q['q']}")
            for ref in re.findall(r'\[\[lab:(\d+)\]\]', l['body']):
                if int(ref) >= lab_ids.get(l['id'], 0): errors.append(f"{l['id']}: lab {ref} not defined")
            for w in re.findall(r'\[\[([\w-]+)(?::[^\]]*)?\]\]', l['body']):
                if w not in ('lab', 'fig', 'sandbox', 'ohm', 'breadboard', 'ledcalc', 'colorcode', 'binary', 'pwm', 'divider', 'pinoutPi', 'pinsEsp32', 'terminal', 'mqtt', 'power', 'whichboard'):
                    errors.append(f"{l['id']}: unknown widget {w}")
            if l['body'].count('```') % 2: errors.append(f"{l['id']}: unbalanced code fences")
    if errors:
        print('\n'.join(errors)); sys.exit(1)
    course = {'title': 'Maker Academy: Raspberry Pi & ESP32', 'levels': levels, 'glossary': gloss, 'lessonsCount': n_lessons}
    content_js = ('window.COURSE = ' + json.dumps(course, ensure_ascii=False) + ';\n'
                  'COURSE.trees = window.TREES;\n'
                  'COURSE.levels.forEach(function (lv) { lv.lessons.forEach(function (l) { if (window.LABS[l.id]) l.labs = window.LABS[l.id]; }); });\n')
    def safe(js):  # never let a script body close its own tag
        return js.replace('</script', '<\\/script')
    html = (SRC / 'shell.html').read_text(encoding='utf-8')
    html = html.replace('/*CSS*/', (SRC / 'style.css').read_text(encoding='utf-8'))
    html = html.replace('<script>/*SIM*/</script>', '<script>' + safe((SRC / 'sim.js').read_text(encoding='utf-8')) + '</script>')
    html = html.replace('<script>/*FX*/</script>', '<script>' + safe((SRC / 'fx.js').read_text(encoding='utf-8')) + '</script>')
    html = html.replace('<script>/*WIDGETS*/</script>', '<script>' + safe((SRC / 'widgets.js').read_text(encoding='utf-8')) + '</script>')
    html = html.replace('<script>/*CONTENT*/</script>', '<script>' + safe(labs_src) + '</script>\n<script>' + safe((SRC / 'trees.js').read_text(encoding='utf-8')) + '</script>\n<script>' + safe(content_js) + '</script>')
    html = html.replace('<script>/*ENGINE*/</script>', '<script>' + safe((SRC / 'engine.js').read_text(encoding='utf-8')) + '</script>')
    DIST.mkdir(exist_ok=True)
    out = DIST / 'Maker-Academy.html'
    out.write_text(html, encoding='utf-8')
    print(f'OK: {len(levels)} levels, {n_lessons} lessons, {n_q} quiz questions, {sum(lab_ids.values())} labs, {len(gloss)} glossary terms -> {out} ({out.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main()
