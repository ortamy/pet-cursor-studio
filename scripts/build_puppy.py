"""Original Biscuit puppy: handcrafted procedural clay/toy sculpture and articulated clips.

Run: blender -b -t 4 --python scripts/build_puppy.py
No generated/scanned/model-library assets. MIT; original to Pet Cursor Studio.
Coordinates before export: front -Y, up +Z. GLTF conversion uses +Z forward, +Y up.
"""
import math
import os
from pathlib import Path
import bpy
from mathutils import Vector, Quaternion
from math import sin, cos, pi, radians

OUT = Path(__file__).resolve().parent.parent / "apps/web/assets"
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for collection in list(bpy.data.materials):
    bpy.data.materials.remove(collection)

def mat(name, hexcode, roughness=.67, coat=.0):
    # hex colours are kept in sRGB, then converted to linear for Blender's PBR.
    def linear(v):
        v=int(v,16)/255
        return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    col=tuple(linear(hexcode[i:i+2]) for i in (0,2,4))+(1,)
    m=bpy.data.materials.new(name)
    m.diffuse_color=col
    m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=col
    p.inputs["Roughness"].default_value=roughness
    p.inputs["Coat Weight"].default_value=coat
    return m

COAT=mat("Coat","D8A16E",.74)
CREAM=mat("Cream","FFF0D6",.79)
EAR=mat("Ear","A8643E",.77)
INNER=mat("InnerEar","C58764",.78)
PAW=mat("Paw","C98D62",.74)
EYE=mat("Eye","241D1C",.20,.18)
EYE_RIM=mat("EyeRing","79503E",.70)
HIGHLIGHT=mat("Catchlight","FFF9ED",.30)
NOSE=mat("Nose","3C2A27",.42)
MOUTH=mat("Mouth","764D3D",.90)
TONGUE=mat("Tongue","D58E86",.70)
COLLAR=mat("Collar","7C9C88",.80)
TAG=mat("Tag","E6B578",.40)

def empty(name,loc,parent=None):
    ob=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(ob)
    if parent: ob.parent=parent
    ob.location=loc
    ob.rotation_mode='XYZ'
    return ob

def finish(ob,name,loc,parent,m):
    ob.name=name
    if parent: ob.parent=parent
    ob.location=loc
    ob.data.materials.append(m)
    for p in ob.data.polygons: p.use_smooth=True
    return ob

def sphere(name,loc,scale,parent,m,segments=20,rings=12,taper=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings, radius=1)
    ob=bpy.context.object
    # bake volume, sculpt modestly tapered lower/upper contours.
    for v in ob.data.vertices:
        x,y,z=v.co
        v.co=(scale[0]*x*(1+taper*z),scale[1]*y,scale[2]*z)
    return finish(ob,name,loc,parent,m)

def loft(name,points,radii,parent,m,sections=14,tip_material=None,tip_start=999):
    """Smooth rounded tube through artist-defined cross section positions; actual volume."""
    pts=[Vector(p) for p in points]
    verts=[tuple(pts[0])]
    ring_ids=[]
    for i in range(1,len(pts)-1):
        center=pts[i]
        direction=(pts[i+1]-pts[i-1]).normalized()
        u=Vector((1,0,0)); u=(u-direction*u.dot(direction))
        if u.length<.05: u=Vector((0,0,1))-direction*direction.z
        u.normalize()
        v=direction.cross(u).normalized()
        a,b=radii[i]
        ring=[]
        for j in range(sections):
            th=2*pi*j/sections
            ring.append(len(verts)); verts.append(tuple(center+a*cos(th)*u+b*sin(th)*v))
        ring_ids.append(ring)
    end=len(verts); verts.append(tuple(pts[-1]))
    faces=[]; materials=[]
    first=ring_ids[0]
    for j in range(sections):
        faces.append((0,first[(j+1)%sections],first[j]));materials.append(0)
    for i in range(len(ring_ids)-1):
        a,b=ring_ids[i],ring_ids[i+1]
        for j in range(sections):
            k=(j+1)%sections
            faces.append((a[j],a[k],b[k],b[j]));materials.append(1 if i>=tip_start else 0)
    last=ring_ids[-1]
    for j in range(sections):
        faces.append((last[j],last[(j+1)%sections],end));materials.append(1 if len(ring_ids)-1>=tip_start else 0)
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(verts,[],faces); mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob)
    finish(ob,name,(0,0,0),parent,m)
    if tip_material:
        mesh.materials.append(tip_material)
        for p,k in zip(mesh.polygons,materials): p.material_index=k
    bpy.ops.object.select_all(action="DESELECT");ob.select_set(True);bpy.context.view_layer.objects.active=ob
    sub=ob.modifiers.new("Smooth sculpted longitudinal contour","SUBSURF");sub.levels=1;sub.render_levels=1
    bpy.ops.object.modifier_apply(modifier=sub.name)
    return ob

def line(name, points, radius, parent, material, resolutions=6):
    # Bezier curve with automatic handles, converted to a smooth low-poly mesh.
    cr=bpy.data.curves.new(name,"CURVE"); cr.dimensions='3D'; cr.resolution_u=5
    cr.bevel_depth=radius; cr.bevel_resolution=1;cr.resolution_u=resolutions;cr.use_fill_caps=True
    spline=cr.splines.new("BEZIER");spline.bezier_points.add(len(points)-1)
    for p,co in zip(spline.bezier_points,points):
        p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    ob=bpy.data.objects.new(name,cr);bpy.context.collection.objects.link(ob);ob.parent=parent
    cr.materials.append(material)
    bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
    bpy.ops.object.convert(target='MESH')
    ob.name=name
    for p in ob.data.polygons:p.use_smooth=True
    return ob

root=empty("Biscuit",(0,0,0))
body=empty("TorsoPivot",(0,0,0),root)
# Custom egg/barrel loft, breadth and haunch volumes merge into a smooth dog profile.
barrel=loft("Barrel",[(0,-.64,.59),(0,-.55,.63),(0,-.39,.65),(0,-.14,.64),(0,.15,.62),(0,.39,.61),(0,.53,.60),(0,.59,.59)],
     [(0,0),(.22,.23),(.31,.29),(.34,.30),(.32,.30),(.33,.28),(.24,.20),(0,0)],body,COAT,20)
# Flush cream bib: project a designed, rounded marking onto the actual barrel mesh.
# This is deliberately NOT a second bulging sphere stuck to the torso.
def chest_marking():
    bpy.context.view_layer.update()
    vs=[];fs=[];segments=32;rings=7
    def sample(x,z):
        hit,loc,normal,_=barrel.ray_cast(Vector((x,-2,z)),Vector((0,1,0)))
        if not hit:raise RuntimeError("Chest marking projection missed sculpt")
        return tuple(loc+normal*.004)
    vs.append(sample(0,.56))
    for i in range(1,rings+1):
        r=i/rings
        for j in range(segments):
            a=2*pi*j/segments
            # slight narrowing near the top, broad rounded lower chest
            x=.217*r*cos(a)*(1-.14*sin(a));z=.55+.205*r*sin(a)
            if sin(a)>0:z-=.028*r*sin(a)**5
            vs.append(sample(x,z))
    for j in range(segments):fs.append((0,1+j,1+(j+1)%segments))
    for i in range(rings-1):
        u=1+i*segments;v=u+segments
        for j in range(segments):k=(j+1)%segments;fs.append((u+j,v+j,v+k,u+k))
    mesh=bpy.data.meshes.new("Cream chest marking");mesh.from_pydata(vs,[],fs);mesh.update()
    ob=bpy.data.objects.new("Cream chest marking",mesh);bpy.context.collection.objects.link(ob)
    return finish(ob,"Cream chest marking",(0,0,0),body,CREAM)
chest_marking()
sphere("Belly",(0,.01,.49),(.24,.34,.13),body,CREAM,24,14)
# A tiny green neck band situated below the head, reads as a subtle accessory.
# Use one ellipse torus rather than heavy tag.
def collar_ring():
    bpy.ops.mesh.primitive_torus_add(major_segments=24,minor_segments=8,major_radius=.256,minor_radius=.032)
    ob=bpy.context.object
    for v in ob.data.vertices:
        # ring circles the tilted neck horizontally, slightly elliptical.
        v.co=(v.co.x*1.02,v.co.y*.84,v.co.z)
    finish(ob,"Collar band",(0,-.33,.81),body,COLLAR)
collar_ring()
sphere("Round brass tag",(0,-.58,.72),(.065,.023,.072),body,TAG,12,8)

head=empty("HeadPivot",(0,-.36,.87),body)
sphere("Head sculpt",(0,-.035,.29),(.434,.353,.415),head,COAT,28,18,.12)
# cream cheek/chin muzzle volume with tapered jaw
sphere("Muzzle sculpt",(0,-.272,.132),(.305,.243,.187),head,CREAM,24,14,-.07)
sphere("Chin",(0,-.30,.045),(.18,.142,.101),head,CREAM,20,10)
# Warm central blaze following the convex forehead; custom elliptical patch has no box edges.
# A thin convex overlay follows the same head curve and blends visually with base.
def blaze_patch():
    verts=[];faces=[];rows=12;cols=8
    for i in range(rows+1):
        t=i/rows
        z=.27+t*.36
        # taper the blaze near brow and top
        width=.055*(sin(pi*t)**.55)+.013*sin(pi*t)
        width=max(.001,width)
        for j in range(cols+1):
            x=(j/cols*2-1)*width
            rx=.434*(1+.12*((z-.29)/.415))
            q=max(0,1-(x/rx)**2-((z-.29)/.415)**2)
            y=-.035-.353*math.sqrt(q)-.003
            verts.append((x,y,z))
    for i in range(rows):
        for j in range(cols):
            a=i*(cols+1)+j
            faces.append((a,a+1,a+cols+2,a+cols+1))
    mesh=bpy.data.meshes.new("Cream blaze");mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new("Cream blaze",mesh);bpy.context.collection.objects.link(ob)
    return finish(ob,"Cream blaze",(0,0,0),head,CREAM)
blaze_patch()

# Eyes pivot independently for blinking. Their outward-pointing normals are slightly
# splayed to retain an appealing 3/4 read, not flat stickers.
eye_pivots=[]
for side,x in [('L',-.213),('R',.213)]:
    sign=-1 if x<0 else 1
    eye=empty("EyePivot_"+side,(x,-.316,.315),head)
    eye.rotation_euler[2]=radians(sign*9)
    eye_pivots.append(eye)
    sphere("Ring_"+side,(0,0,0),(.105,.036,.120),eye,EYE_RIM,20,12)
    sphere("Eye_"+side,(0,-.027,.002),(.083,.038,.097),eye,EYE,20,12)
    sphere("Glint_"+side,(-.024,-.064,.035),(.020,.010,.021),eye,HIGHLIGHT,12,8)
    sphere("Tiny glint_"+side,(.025,-.065,-.020),(.009,.005,.009),eye,HIGHLIGHT,10,6)
# dark heart-shaped nose, subtly triangular lower half by taper profile
sphere("Bean nose",(0,-.491,.226),(.107,.052,.071),head,NOSE,22,12,.33)
# Small gentle smile sculpted in two curves. Ends tuck into the rounded muzzle.
line("Philtrum",[(0,-.514,.177),(0,-.514,.134),(0,-.505,.111)],.010,head,MOUTH)
line("Smile L",[(0,-.505,.111),(-.038,-.501,.075),(-.086,-.474,.080),(-.131,-.452,.107)],.0105,head,MOUTH)
line("Smile R",[(0,-.505,.111),(.038,-.501,.075),(.086,-.474,.080),(.131,-.452,.107)],.0105,head,MOUTH)
# tiny lower lip, intentionally not an always-visible tongue.
# Sculpt ears like asymmetric folded paddles rather than spherical lobes.
ears=[]
for side,s in [('L',-1),('R',1)]:
    e=empty("EarPivot_"+side,(s*.327,.025,.465),head)
    ears.append(e)
    pts=[(0,0,.054),(s*.04,0,.039),(s*.12,-.008,-.022),(s*.177,-.02,-.125),
         (s*.182,-.033,-.240),(s*.142,-.035,-.350),(s*.082,-.022,-.407),(s*.04,-.01,-.418)]
    rad=[(0,0),(.073,.077),(.116,.093),(.132,.086),(.126,.077),(.101,.062),(.05,.039),(0,0)]
    loft("Floppy ear "+side,pts,rad,e,EAR,20)
    # A thin organically tapered inner panel is slightly lighter, on forward-facing fold.
    inner=[(s*.076,-.067,-.04),(s*.105,-.083,-.067),(s*.136,-.098,-.143),
           (s*.149,-.098,-.233),(s*.114,-.086,-.312),(s*.08,-.058,-.349)]
    r=[(0,0),(.037,.020),(.065,.023),(.060,.018),(.035,.012),(0,0)]
    loft("Ear fold "+side,inner,r,e,INNER,14)

legs=[]
# parent all legs to torso, but independently pivot at shoulder/hip.
for side,s in [('L',-1),('R',1)]:
    for row,y in [('Front',-.335),('Hind',.33)]:
        is_front=row=='Front'
        leg=empty(row+"Leg_"+side,(s*(.225 if is_front else .241),y,.55),body)
        # upper leg broad and tapered, with shoulders/hips sculpted independently.
        if is_front:
            sphere(row+" shoulder "+side,(s*.012,-.007,-.08),(.121,.157,.199),leg,COAT,18,12,-.2)
            knee=empty("Wrist_"+side,(s*.01,-.025,-.24),leg)
            sphere("Fore shin "+side,(0,-.01,-.067),(.098,.107,.129),knee,COAT,16,10)
            sphere("Front paw "+side,(0,-.065,-.218),(.128,.162,.091),knee,CREAM,20,10,-.14)
            # toe creases follow the upper-front surface, tiny and readable at hero scale

        else:
            sphere(row+" haunch "+side,(s*.014,.012,-.06),(.179,.208,.225),leg,COAT,20,12,.22)
            knee=empty("Hock_"+side,(s*.025,.02,-.23),leg)
            sphere("Rear shin "+side,(0,.035,-.067),(.106,.121,.145),knee,COAT,16,10)
            sphere("Rear paw "+side,(0,-.055,-.225),(.126,.161,.091),knee,CREAM,20,10,-.14)

        legs.append((row,side,leg,knee))
tail=empty("TailPivot",(0,.51,.68),body)
loft("Curled tail",[(0,0,-.015),(0,.055,.010),(0,.16,.060),(0,.245,.14),(0,.272,.23),
                    (.01,.242,.32),(.02,.177,.385),(.02,.102,.404),(.012,.05,.389)],
     [(0,0),(.086,.083),(.092,.085),(.084,.071),(.071,.065),(.058,.056),(.045,.045),(.025,.027),(0,0)],
     tail,COAT,16,CREAM,tip_start=4)

# Recalculate mesh normals: custom lofts use consistent loop order but normals
# are recomputed to ensure outward facing surfaces and collision-free export.
for ob in list(bpy.context.scene.objects):
    if ob.type!='MESH':continue
    bpy.ops.object.select_all(action='DESELECT');ob.select_set(True)
    bpy.context.view_layer.objects.active=ob
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')

# Animation states sculpted as true articulated joint movements.
animated=[body,head,tail]+ears+eye_pivots+[v for _,_,u,l in legs for v in (u,l)]
rest={ob.name:(ob.location.copy(),ob.rotation_euler.copy(),ob.scale.copy()) for ob in animated}
FPS=30
bpy.context.scene.render.fps=FPS

def base_pose():
    for o in animated:
        loc,rot,scale=rest[o.name];o.location=loc;o.rotation_euler=rot;o.scale=scale

def rotate(o,x=0,y=0,z=0):
    rot=rest[o.name][1]
    o.rotation_euler=(rot.x+radians(x),rot.y+radians(y),rot.z+radians(z))

def offset(o,x=0,y=0,z=0):
    loc=rest[o.name][0]
    o.location=loc+Vector((x,y,z))

def setscale(o,x=1,y=1,z=1):o.scale=(x,y,z)
def blink(amount):
    for e in eye_pivots:setscale(e,1,1,max(.10,1-amount*.9))

def gait(t, running=False):
    cycle=2*pi*t
    # diagonal trot with each limb at a distinct phase. Swing limbs
    # rotate from hips and bend at wrists/hocks, not a bouncing still prop.
    a=29 if running else 17
    bounce=.037 if running else .016
    offset(body,z=bounce*(1-cos(2*cycle)))
    rotate(body,x=(2 if running else 1.5)*sin(cycle),y=1.3*sin(cycle))
    rotate(head,x=-4*sin(2*cycle),y=2*sin(cycle),z=-2*sin(cycle))
    for row,side,l,k in legs:
        phase=cycle+(0 if (row=='Front')==(side=='L') else pi)
        stride=sin(phase);lift=max(0,cos(phase))
        rotate(l,x=a*stride,y=(1 if side=='L' else -1)*2*lift)
        rotate(k,x=-a*.67*lift if row=='Front' else a*.5*lift)
    rotate(tail,y=6*sin(cycle),z=20*sin(cycle+pi/3))
    for j,e in enumerate(ears):rotate(e,x=7*sin(cycle+1+j*.25),y=(1 if j else -1)*4*cos(cycle))
    blink(max(0,1-abs(t-.78)/.055)*.45)

def pose(name,t):
    base_pose()
    c=2*pi*t
    if name=='Idle':
        b=.009*(1-cos(c))
        offset(body,z=b);rotate(head,x=1.8*sin(c),y=1.8*sin(.5*c))
        rotate(tail,z=15*sin(2*c))
        blink(max(0,1-abs(t-.72)/.055))
        for j,e in enumerate(ears):rotate(e,x=1.9*sin(c+j*.9),y=1*sin(c))
    elif name=='Walk':gait(t)
    elif name=='Run':gait(t,True)
    elif name=='Hop':
        # anticipation and elastic landing
        if t<.24:
            p=sin(pi*t/.48);z=-.06*p;sq=1-.065*p
        elif t<.76:
            p=sin(pi*(t-.24)/.52);z=.255*p;sq=1+.05*p
        else:
            p=sin(pi*(t-.76)/.24);z=-.034*p;sq=1-.04*p
        offset(body,z=z);setscale(body,1+.3*(1-sq),1+.3*(1-sq),sq)
        for row,side,l,k in legs:
            p=max(0,z/.255)
            rotate(l,x=(-1 if row=='Front' else 1)*20*p)
            rotate(k,x=(1 if row=='Front' else -1)*31*p)
        rotate(head,x=-10*max(0,z/.255))
        rotate(tail,z=22*sin(c),y=10*sin(c))
        for j,e in enumerate(ears):rotate(e,x=12*sin(c+j*.4))
        blink(max(0,1-abs(t-.80)/.12)*.9)
    elif name=='Sleep':
        # curled sideward rest; limbs fold and chin nestles down, visible breathing.
        offset(body,z=-.21+.009*(1-cos(c)))
        rotate(body,x=2+.6*sin(c),y=2+.4*cos(c))
        offset(head,y=.018,z=-.075+.004*sin(c))
        rotate(head,x=36+.8*sin(c),y=-9+.3*sin(c),z=-8+.3*cos(c))
        for row,side,l,k in legs:
            rotate(l,x=(69 if row=='Front' else -67)+.6*sin(c))
            rotate(k,x=(10 if row=='Front' else -9)+.5*sin(c))
        rotate(tail,x=24+.8*sin(c),z=22+.5*cos(c))
        blink(.995+.004*sin(c))
        for e in ears:rotate(e,x=11,y=2*sin(c))
    elif name=='Shake':
        e=sin(pi*t)
        rotate(body,y=9*e*sin(8*pi*t),z=3*e*sin(8*pi*t))
        rotate(head,y=23*e*sin(8*pi*t),z=15*e*sin(8*pi*t+.4))
        rotate(tail,z=24*e*sin(8*pi*t-.9))
        for j,ear in enumerate(ears):rotate(ear,x=28*e*sin(8*pi*t-(.7+j*.6)),y=(1 if j else -1)*16*e)
        blink(e*.5)
    elif name=='Scroll':
        # little forward-and-back tumble, remaining safely upright and legible
        e=sin(pi*t)
        rotate(body,x=19*e*cos(c),y=12*e*sin(c))
        rotate(head,x=-17*e*cos(c),z=13*e*sin(c))
        offset(body,z=.055*e)
        for row,side,l,k in legs:
            rotate(l,x=12*e*sin(c+(pi if row=='Hind' else 0)));rotate(k,x=-18*e*sin(c))
        rotate(tail,z=34*e*sin(2*c))
        for j,ear in enumerate(ears):rotate(ear,x=13*e*sin(c+j))
    elif name=='Perch':
        # hocks fold under a seated puppy while front paws stay active.
        offset(body,z=-.06+.007*sin(c));rotate(body,x=-12+.4*sin(c))
        rotate(head,x=-7,y=4*sin(c),z=7)
        for row,side,l,k in legs:
            if row=='Hind':
                rotate(l,x=-60+.7*sin(c));rotate(k,x=-10+.5*cos(c))
            else:
                rotate(l,x=26+.5*sin(c));rotate(k,x=17+.5*cos(c))
        rotate(tail,z=17*sin(c));blink(max(0,1-abs(t-.67)/.10)*.8)
    elif name=='Surprise':
        e=sin(pi*t);offset(body,z=.075*e)
        rotate(head,x=-18*e,y=-11*e,z=3*e);rotate(tail,y=-13*e,z=24*e*sin(c))
        for j,ear in enumerate(ears):rotate(ear,x=-34*e,y=(1 if j else -1)*25*e)
        for row,side,l,k in legs:rotate(l,x=(8 if row=='Front' else -8)*e)
        blink(max(0,1-abs(t-.85)/.07))
    else:raise ValueError(name)

clips={"Idle":2.4,"Walk":.72,"Run":.48,"Hop":.8,"Sleep":2.6,"Shake":.78,"Scroll":.85,"Perch":2.1,"Surprise":.86}
# Each joint gets a separate Action per clip, with equal NLA track names.
# GLTF export combines tracks across joints by these names into a model-level clip.
for clip,duration in clips.items():
    frames=max(4,round(duration*FPS))
    # Every third frame, articulate and interpolate. Preserve short blinks at full rate.
    ticks=sorted(set(range(0,frames+1,2))|{frames})
    for ob in animated:
        if not ob.animation_data:ob.animation_data_create()
        action=bpy.data.actions.new(f"{clip}__{ob.name}")
        ob.animation_data.action=action
    for f in ticks:
        pose(clip,f/frames)
        for ob in animated:
            ob.keyframe_insert(data_path='location',frame=f+1,group='Transform')
            ob.keyframe_insert(data_path='rotation_euler',frame=f+1,group='Transform')
            ob.keyframe_insert(data_path='scale',frame=f+1,group='Transform')
    for ob in animated:
        action=ob.animation_data.action
        # LINEAR poses for predictable exported transforms; samples are smooth in source.
        try:
            for fc in action.fcurves:
                for k in fc.keyframe_points:k.interpolation='LINEAR'
        except Exception:pass
        slot=getattr(ob.animation_data,'action_slot',None)
        ob.animation_data.action=None
        track=ob.animation_data.nla_tracks.new();track.name=clip
        strip=track.strips.new(clip,1,action)
        if hasattr(strip,'action_slot') and slot:
            try:strip.action_slot=slot
            except Exception:pass
        track.mute=True

base_pose()
bpy.context.scene.frame_set(1)
# unmute clips for export as named tracks (Blender glTF exporter handles solo).
for ob in animated:
    for track in ob.animation_data.nla_tracks:track.mute=False
bpy.ops.object.select_all(action='DESELECT')
for ob in bpy.context.scene.objects: ob.select_set(True)
bpy.context.view_layer.objects.active=root

# Explicitly exclude cameras and light from GLB by exporting before adding either.
bpy.ops.export_scene.gltf(filepath=str(OUT/"puppy.glb"),export_format='GLB',
    use_selection=True, export_yup=True, export_texcoords=False,export_normals=True,
    export_materials='EXPORT', export_animations=True, export_animation_mode='NLA_TRACKS',
    export_force_sampling=True, export_frame_step=2, export_optimize_animation_size=True,
    export_cameras=False,export_lights=False)

# Restore neutral, photogenic stance for original transparent poster.
for ob in animated:
    for track in ob.animation_data.nla_tracks:track.mute=True
base_pose()
bpy.context.scene.frame_set(1)
base_pose()

# A deliberate studio render: bright neutral-warm key, cool rim and broad bounce.
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.device="CPU"; scene.cycles.samples=192;scene.cycles.use_denoising=False
scene.render.resolution_x=640;scene.render.resolution_y=640;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA"
scene.render.film_transparent=True
scene.world.color=(.55,.55,.55)
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.1
def area(name,loc,energy,size,col):
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.shape='DISK';data.size=size;data.color=col
    ob=bpy.data.objects.new(name,data);scene.collection.objects.link(ob);ob.location=loc
    ob.rotation_euler=(Vector((0,-.06,.8))-ob.location).to_track_quat('-Z','Y').to_euler()
    return ob
area("Softbox key",(-3.2,-4.3,5),430,4.0,(1,.94,.87))
area("Fill",(3.6,-3.1,2.7),180,3.1,(.87,.94,1))
area("Golden rim",(1.5,3.1,3.9),430,2.6,(1,.86,.73))
cam=bpy.data.cameras.new("Studio");co=bpy.data.objects.new("Studio",cam);scene.collection.objects.link(co)
co.location=(4.7,-6.8,2.75)
co.rotation_euler=(Vector((0,-.04,.81))-co.location).to_track_quat('-Z','Y').to_euler()
scene.camera=co;cam.type='ORTHO';cam.ortho_scale=2.18
scene.render.filepath=str(OUT/"puppy-render.png")
bpy.ops.render.render(write_still=True)
print("PUPPY_GENERATED", (OUT/"puppy.glb").stat().st_size)
