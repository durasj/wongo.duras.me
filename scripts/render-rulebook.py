"""Render the pieces and die for set 01, card 1, hard, roll 6 with Blender 4.3.
Run node scripts/export-pieces.mjs first, then bash scripts/render-tacustav-cover.sh
to build both family covers with the same transparent workbench render.
"""
import bpy
import json
import sys
import math
from mathutils import Vector, Matrix
from pathlib import Path

root = Path(__file__).resolve().parents[1]
args = sys.argv[sys.argv.index('--')+1:]
out = Path(args[0]).resolve()
preview = 'preview' in args
workbench = 'tacustav' in args
folder = root / 'public/downloads/pieces'
models = json.loads((folder/'manifest.json').read_text())['pieces']
deck = json.loads((root/'src/data/dice-cards.json').read_text())
card = next(c for c in deck['packs'][0]['cards'] if c['slot']==1 and c['difficulty']=='hard')
code = card['codes'][5]
puzzle = next(p for p in json.loads((root/'src/data/puzzles.json').read_text()) if p['code']==code)
assert code=='W3-H-033' and puzzle['pieceIds']==[4,6,10,15]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=6 if preview else 72
sc.cycles.use_denoising=False
sc.cycles.max_bounces=5
sc.render.resolution_x = 840 if preview else 2480
sc.render.resolution_y = round(sc.render.resolution_x * .59) if workbench else (560 if preview else 1654)
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.quality=95
sc.render.filepath=str(out)
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - High Contrast'
sc.world=bpy.data.worlds.new("Fill")
sc.world.color=(.52,.55,.63)
def point(obj,at):
    obj.rotation_euler=(Vector(at)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(pos,size,power,tint):
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object
    lamp.data.energy=power
    lamp.data.shape='DISK'
    lamp.data.size=size
    lamp.data.color=tint
    point(lamp,(0,0,0))
if workbench:
    # The window is to the left of the pieces and slightly behind them.
    sc.render.film_transparent=True
    sc.render.image_settings.color_mode='RGBA'
    sc.world.color=(.50,.54,.63)
    light((-7.5,1.0,9),5.2,1310,(1,.92,.79))
    light((3,-5,6),7,351,(1,.96,.91))
else:
    light((-7,-3,9),5,1000,(1,.94,.85))
    light((3,4,6),4,320,(.94,.97,1))
def material(name,color,plastic=False):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    shader=nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Roughness'].default_value=.55 if plastic else .87
    shader.inputs['Specular IOR Level'].default_value=.28
    if plastic:
        noise=nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=260
        noise.inputs['Detail'].default_value=2
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.17
        bump.inputs['Distance'].default_value=.004
        m.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        m.node_tree.links.new(bump.outputs['Normal'],shader.inputs['Normal'])
    return m
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.0002))
if workbench:
    # Retain soft contact shadows and use the colour of the bench for bounce.
    bpy.context.object.is_shadow_catcher=True
    bpy.context.object.data.materials.append(material('Oak',(.52,.265,.11)))
else:
    bpy.context.object.data.materials.append(material('Ivory',(.90,.776,.60)))
def piece(id,x,y,angle,upright=False):
    info=models[id-1]
    bpy.ops.wm.stl_import(filepath=str(folder/info['filename']))
    ob=bpy.context.object
    # Cyclic permutation keeps handedness. Lay the other two pieces as printed.
    rot=Matrix(((0,1,0),(0,0,1),(1,0,0))) if upright else Matrix.Identity(3)
    assert rot.determinant()==1
    coords=[rot@v.co/info['unitMm'] for v in ob.data.vertices]
    ctr=Vector([(min(p[i] for p in coords)+max(p[i] for p in coords))*.5 for i in range(2)]+[min(p.z for p in coords)])
    for vert,p in zip(ob.data.vertices,coords): vert.co=p-ctr
    ob.data.update()
    ob.location=(x,y,0)
    ob.rotation_euler.z=math.radians(angle)
    bevel=ob.modifiers.new('Edge highlights','BEVEL')
    bevel.width=.004
    bevel.segments=3
    bevel.harden_normals=True
    ob.modifiers.new('Normals','WEIGHTED_NORMAL')
    rgb=tuple((int(info['hex'][i:i+2],16)/255)**2.2 for i in (1,3,5))
    ob.data.materials.append(material(info['color'],rgb,True))

def die(x,y,angle):
    # The 15 mm numbered die uses the same scale as the printed pieces.
    half=15/(2*models[0]['unitMm'])
    bpy.ops.mesh.primitive_cube_add(size=2*half)
    body=bpy.context.object
    body.data.materials.append(material('Red die',(.60,.002,.006)))
    bevel=body.modifiers.new('Rounded corners','BEVEL')
    bevel.width=.075
    bevel.segments=8
    bevel.harden_normals=True
    body.modifiers.new('Face normals','WEIGHTED_NORMAL')
    ink=material('White ink',(.97,.97,.96))
    # Only the three visible faces. The underlined 6 selects W3-H-033.
    for digit,rotation in [('6',(0,0,0)),('4',(90,0,0)),('5',(90,0,90))]:
        bpy.ops.object.text_add()
        label=bpy.context.object
        label.parent=body
        label.rotation_euler=tuple(map(math.radians,rotation))
        label.location=label.rotation_euler.to_matrix() @ Vector((0,0,half+.001))
        label.data.body=digit
        label.data.align_x='CENTER'
        label.data.align_y='CENTER'
        label.data.size=.59
        label.data.materials.append(ink)
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,-.249,half+.001))
    underline=bpy.context.object
    underline.parent=body
    underline.scale=(.14,.026,1)
    underline.data.materials.append(ink)
    body.rotation_euler.z=math.radians(angle)
    body.location=(x,y,half)

if workbench:
    piece(4,-3.18,3.21,-21,True)
    piece(6,2.55,3.87,141)
    piece(10,-2.06,-2.42,132)
    piece(15,2.44,-2.22,18,True)
    die(5.05,-2.83,-50)
    bpy.ops.object.camera_add(location=(0,-15.5,10.3))
    cam=bpy.context.object
    point(cam,(0,0,.67))
    cam.data.lens=44
else:
    piece(4,-2.1,1.97,-16,True)
    piece(6,1.80,2.0,155)
    piece(10,-1.97,-2.47,121)
    piece(15,1.99,-2.36,20,True)
    bpy.ops.object.camera_add(location=(0,-20,19.4))
    cam=bpy.context.object
    point(cam,(0,0,.57))
    cam.data.type='ORTHO'
    cam.data.ortho_scale=10.25
sc.camera=cam
bpy.ops.render.render(write_still=True)
