# SPDX-License-Identifier: MPL-2.0
"""Generate small slicer fixtures from scratch, without any user print files."""
from pathlib import Path
import struct
import sys
import zipfile
import zlib

root = Path(sys.argv[1])
metadata = b"estimated printing time (normal mode) = 32m 43s\nfilament used [g] = 6.88\n"
(root / "gauge.gcode").write_bytes(b"".join(b"; " + line for line in metadata.splitlines(True)))
(root / "check.gcode").write_text(";TIME:1200\n;Filament used: 4.68cm3\n")

# Version 1, no checksum, one compressed print metadata block using INI encoding.
payload = zlib.compress(metadata)
header = struct.pack("<4sIH", b"GCDE", 1, 0)
block = struct.pack("<HHIIH", 4, 1, len(metadata), len(payload), 0)
(root / "gauge.bgcode").write_bytes(header + block + payload)

with zipfile.ZipFile(root/'plates.gcode.3mf','w',zipfile.ZIP_DEFLATED) as f:
    f.writestr('Metadata/slice_info.config','''<?xml version="1.0"?>
    <config><plate><metadata key="index" value="1"/><metadata key="prediction" value="4200"/>
    <metadata key="weight" value="30"/><filament type="PLA" used_g="30"/></plate>
    <plate><metadata key="index" value="3"/><metadata key="prediction" value="3000"/>
    <filament type="PLA" used_g="3.27"/><filament type="PETG" used_g="4"/></plate></config>''')
with zipfile.ZipFile(root/'embedded.3mf','w',zipfile.ZIP_DEFLATED) as f:
    f.write(root/'gauge.gcode','Metadata/plate_1.gcode')
with zipfile.ZipFile(root/'unsliced.3mf','w',zipfile.ZIP_STORED) as f:
    f.writestr('3D/3dmodel.model','<model/>')
