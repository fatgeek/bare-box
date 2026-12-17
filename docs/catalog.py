# SPDX-License-Identifier: MPL-2.0
"""Rebuild catalog weights with OpenSCAD and PrusaSlicer 2.9.2 from the repo root."""
import json, re, subprocess, tempfile
from pathlib import Path

models = {
 'washer':'M4 washer|12 mm wide, 4.5 mm hole, 2 mm thick',
 'spacer':'M3 spacer|8 mm tall with a 3.5 mm bore',
 'tag':'Key tag|50 × 19 mm with a 5 mm keyring hole',
 'bobbin':'Cord winder|68 mm long with two end slots',
 'bookmark':'Diamond bookmark|132 × 24 mm with a tassel hole',
 'plant':'Plant marker|122 mm long with a flat writing surface',
 'stringing':'Stringing test|Two 25 mm towers, 36 mm apart',
 'stand':'Place card stand|55 mm wide with a tilted 2.5 mm slot',
 'tray':'Parts tray|74 × 52 mm for small hardware',
 'coaster':'Recessed coaster|95 mm across with an 89 mm recess',
 'cup':'Desktop cup|65 mm tall with a 54 mm opening',
}
profile = ['--layer-height','0.2','--first-layer-height','0.2','--nozzle-diameter','0.4',
           '--filament-diameter','1.75','--perimeters','2','--fill-density','15%',
           '--fill-pattern','grid','--top-solid-layers','4','--bottom-solid-layers','4',
           '--skirts','0','--threads','2']
catalog = []
with tempfile.TemporaryDirectory() as temp:
    for key, text in models.items():
        stl = Path('web/models') / (key+'.stl')
        subprocess.run(['openscad','--export-format','binstl','-D',f'part="{key}"',
                        '-o',stl,'docs/catalog.scad'],check=True)
        weights = []
        for density in ['1.24','1.27']:
            gcode = Path(temp) / 'sample.gcode'
            subprocess.run(['prusa-slicer',*profile,'--filament-density',density,
                            '--export-gcode','-o',gcode,stl],check=True)
            grams = re.search(r'^; filament used \[g\] = ([\d.]+)',gcode.read_text(),re.M)
            weights.append(float(grams[1]))
        name, detail = text.split('|')
        catalog.append(dict(key=key,name=name,detail=detail,pla=weights[0],petg=weights[1]))
Path('web/models/catalog.js').write_text('// SPDX-License-Identifier: MPL-2.0\nconst catalog = '+json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
