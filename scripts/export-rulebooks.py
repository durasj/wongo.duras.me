"""Generate three sheets of rules plus the edition cover from bilingual Markdown."""
from pathlib import Path
import html
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
def read(name):
    return (ROOT / name).read_text(encoding="utf-8")

EDITIONS = json.loads(read('src/data/editions.json'))
PIECES = json.loads(read('src/data/pieces.json'))
BY_ID = {p['id']: p for p in PIECES}
PALETTE = {p['color']: p['hex'] for p in PIECES}
DIAGRAM = json.loads(subprocess.check_output(['node', ROOT/'scripts/lib/rulebook-diagrams.mjs']))
CSS = read('scripts/rulebook-style.css') + ':root{' + ''.join(
    f'--filament-{key}:{v};' for key,v in PALETTE.items()) + '}'

def inline(s):
    return re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', html.escape(s))

def md(s):
    blocks=[]
    for block in s.strip().split('\n\n'):
        if block.startswith('## '):
            blocks.append('<h3>'+inline(block[3:])+'</h3>')
        elif block.startswith('- ') or block.startswith('1. '):
            tag = 'ul' if block.startswith('- ') else 'ol'
            items = [inline(re.sub(r'^(- |\d+\. )','',line)) for line in block.splitlines()]
            blocks.append(f'<{tag}>' + ''.join(f'<li>{item}</li>' for item in items) + f'</{tag}>')
        elif block:
            blocks.append('<p>'+inline(block)+'</p>')
    return '\n'.join(blocks)

def columns(s,kind=''):
    left,right=s.split('<!-- column -->')
    return f'<div class="columns {kind}"><div>{md(left)}</div><div>{md(right)}</div></div>'

def ruler(special):
    if special:
        return ''
    # Explicit vector ticks stay crisp on paper and in the PDF viewer.
    marks=''.join(f'M{x} 3V{1 if x%10==0 else 2}' for x in range(0,210,2))
    return f'<svg class="ruler" viewBox="0 0 210 3" preserveAspectRatio="none" aria-hidden="true"><path d="{marks}" stroke="currentColor" stroke-width=".2"/></svg>'

def guide(tip,sk,special,page):
    if not special:
        name={2:'Pat',3:'Mat',4:'Pat'}[page]
        return f'''<aside class="guide duo-guide"><img src="/art/{name.lower()}.jpg" alt="">
        <div><strong>{name}</strong><p>{inline(tip)}</p></div></aside>'''
    name='Axel, stavbyvedúci' if sk else 'Axel, site foreman'
    return f'''<aside class="guide axel-guide"><div class="crew-photo-crop">
    <img alt="" src="/art/tacustav/axel-stavbyveduci.jpg"></div>
    <div><strong>{name}</strong><p>{inline(tip)}</p></div></aside>'''

def icon(i):
    return DIAGRAM['icons'][str(i)]

def inventory(sk):
    tables=[]
    for half in [PIECES[:8],PIECES[8:]]:
        rows=''.join(f'''<tr data-piece="{p['id']}"><th scope="row"><div><b>#{p['id']:02d}</b>
            {icon(p['id'])}</div></th><td>{p['quantity4']}</td><td>{p['quantity8']}</td></tr>''' for p in half)
        labels=['Dielik','2–4 hráči','5–8 hráčov'] if sk else ['Piece','2–4 players','5–8 players']
        head=''.join(f'<th scope="col">{l}</th>' for l in labels)
        tables.append(f'<table><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>')
    return '<div class="columns inventory">'+''.join(tables)+'</div>'

def layer(index,sk):
    w,h=DIAGRAM['w'],DIAGRAM['h']
    cells=[]
    for xy,i in DIAGRAM['layers'][index].items():
        x,y=map(int,xy.split(','))
        p=BY_ID[i]
        fg='#fff' if p['color'] in ('blue','red') else '#101726'
        cells.append(f'''<g transform="translate({x*32} {(h-y-1)*32})">
        <rect x="0.5" y="0.5" width="31" height="31" fill="{p['hex']}"/>
        <text x="16" y="21" fill="{fg}" text-anchor="middle" font-size="14" font-weight="800">{i:02d}</text></g>''')
    label=(('Spodná vrstva','Horná vrstva') if sk else ('Bottom layer','Top layer'))[index]
    return f'<figure><svg viewBox="0 0 {32*w} {32*h}">{"".join(cells)}</svg><figcaption>{label}</figcaption></figure>'

def example(sk):
    label='Sada 01 · Karta 1 · Ťažká strana · Hod 6' if sk else 'Set 01 · Card 1 · Hard side · Roll 6'
    pips=''.join(f'<circle cx="{x}" cy="{y}" r="2.1"/>' for x in (6,16) for y in (5,11,17))
    die=f'<svg class="die" viewBox="0 0 22 22" aria-hidden="true">{pips}</svg>'
    pieces=''.join(f'<figure>{icon(i)}<figcaption>#{i:02d}</figcaption></figure>' for i in DIAGRAM['ids'])
    return f'''<section class="example" data-card="{DIAGRAM['card']}"><header>{die}<strong>{label}</strong>
    <span>{DIAGRAM['code']}</span></header><div class="assembly"><div class="parts">{pieces}</div>
    <div class="layers">{layer(0,sk)}{layer(1,sk)}</div></div></section>'''

def gem(color):
    return f'''<svg viewBox="0 0 76 60" aria-hidden="true" fill="{PALETTE[color]}">
    <path d="M1 21 18 2H58L75 21 38 59Z"/><path d="M1 21H75L58 2H18Z" fill="#fff" opacity=".22"/>
    <path d="M1 21H22L38 59Z" fill="#000" opacity=".16"/><path d="M54 21H75L38 59Z" fill="#000" opacity=".29"/>
    <path d="M22 21 38 2 54 21Z" fill="#fff" opacity=".43"/><path d="M18 2 22 21H1Z" fill="#fff" opacity=".27"/>
    <path d="M58 2 54 21H75Z" fill="#000" opacity=".14"/></svg>'''

def gems(sk):
    names=['Červený','Modrý','Zelený','Jantárový'] if sk else ['Red','Blue','Green','Amber']
    points=['4 body','3 body','2 body','1 bod'] if sk else ['4 points','3 points','2 points','1 point']
    items=''
    for i,(color,n) in enumerate(zip(['red','blue','green','yellow'],[18,27,18,27])):
        items+=f'<figure>{gem(color)}<figcaption>{names[i]} · {n}×<b>{points[i]}</b></figcaption></figure>'
    return '<div class="gems">'+items+'</div>'

def sheet(source,page,sk,special,edition_name):
    title,rest=source.strip().split('\n',1)
    rest,tip=rest.strip().rsplit('\n> ',1)
    note=guide(tip,sk,special,page)
    if page==2:
        box,counts=rest.split('## ',1)
        body=columns(box,'box')+md('## '+counts.split('<!-- inventory -->')[0])+inventory(sk)+note
    elif page==3:
        intro,game=rest.split('<!-- columns -->')
        body='<div class="goal">'+md(intro)+'</div>'+columns(game.split('<!-- example -->')[0],'game')+example(sk)+note
    else:
        rewards=rest.split('<!-- columns -->')[1].split('<!-- score -->')[0]
        total='7 bodov' if sk else '7 points'
        calc=f'<div class="calc">{gem("red")} 4 <i>+</i> {gem("blue")} 3 <i>=</i> {total}</div>'
        body=gems(sk)+columns(rewards,'scoring')+f'<div class="score">{note}{calc}</div>'
    section='Pravidlá hry' if sk else 'Game rules'
    return f'''<section class="sheet page-{page}"><div class="brand"><b>{edition_name}</b><span>{section}</span>{ruler(special)}</div>
    <h2>{html.escape(title.removeprefix('# '))}</h2>{body}
    <footer class="folio"><span>wongo.duras.me</span><b>{page} / 4</b></footer></section>'''

def cover(sk,special,edition,config,edition_name,title):
    specs='2–8 hráčov · 30+ minút · 9 kôl · 10+' if sk else '2–8 players · 30+ minutes · 9 rounds · Ages 10+'
    link='Riešenia' if sk else 'Solutions'
    alt=('Pat a Mat pri krivej vtáčej búdke. Na stole pred nimi ležia dieliky 04, 06, 10 a 15 zo zadania W3-H-033.'
         if sk else 'Pat and Mat with a crooked birdhouse. Pieces 04, 06, 10 and 15 from W3-H-033 rest on the workbench in front of them.')
    if special:
        alt=('Na drevenom stole pred Axelom ležia dieliky 04, 06, 10 a 15 zo zadania W3-H-033. Axel má na prilbe nápis „STAVBYVEDÚCI“. Za ním štyria maliari maľujú stenu vo farbách dielikov.'
             if sk else 'Pieces 04, 06, 10 and 15 from W3-H-033 rest on a wooden workbench in front of Axel. His hard hat reads “STAVBYVEDÚCI” (site foreman). Behind him, four painters paint the wall in the colours of the pieces.')
    alt+=(' Medzi dielikmi ležia tri karty zo sady 01. Vedľa nich sú vrecúško s drahokamami, presýpacie hodiny a červená kocka so šestkou navrchu.'
          if sk else 'Three cards from set 01 lie between the pieces, beside a pouch of gems, a sand timer and a red die showing six.')
    art=f'<img class="cover-art" src="{config["artwork"]}" alt="{alt}">'
    family='Rodinná edícia' if sk else 'Family edition'
    subtitle='' if special else f' · {family}'
    return f'''<section class="rulebook-cover" aria-label="{title}">
    <header class="cover-heading"><h1>WONGO<span>3D</span></h1>
    <div><b>{title}</b>{subtitle}<span>{edition_name}</span></div>{ruler(special)}</header>
    <div class="artwork">{art}</div>
    <div class="cover-bottom"><div class="cover-specs">{specs}</div>
    <a class="cover-access" href="{config['url']}"><div><b>{link}</b>wongo.duras.me</div>
    <img class="cover-qr" src="/art/qr-{edition}.svg" alt="{link}"></a></div></section>'''

for edition,config in EDITIONS.items():
    special = edition=='tacustav-2026'
    style = 'tacustav' if special else edition
    css = CSS + read(f'scripts/{style}-rulebook-style.css')
    destination=ROOT/'public'/config['rulesPath'].lstrip('/')
    destination.mkdir(parents=True,exist_ok=True)
    for lang in ['sk','en']:
        sk=lang=='sk'
        title,back,download,print_label=(
            ('Pravidlá hry','Späť na Wongo','Stiahnuť PDF','Vytlačiť') if sk else
            ('Game rules','Back to Wongo','Download PDF','Print'))
        name=html.escape(config['label'])
        pages=read(f'docs/rulebook-{lang}.md').split('\n---\n')
        assert len(pages)==3
        body=cover(sk,special,edition,config,name,title)
        body+=''.join(sheet(p,i,sk,special,name) for i,p in enumerate(pages,2))
        result=f'''<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(config['name'])} — {title}</title><style>{css}</style></head>
<body data-edition="{edition}"><nav class="toolbar" aria-label="{title}">
<a href="{config['url']}">← {back}</a><div><a class="pdf-download" href="rulebook-{lang}.pdf" download>{download}</a>
<button type="button" onclick="window.print()">{print_label}</button></div></nav><main>{body}</main></body></html>
'''
        (destination/f'rulebook-{lang}.html').write_text(result,encoding="utf-8")
