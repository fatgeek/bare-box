// SPDX-License-Identifier: CC-BY-4.0
// Bare Box mini prints. Dimensions in millimeters. Choose with -D 'part="tray"'.
part = "tray";
$fn = 64;
module rounded(w,d,r,h) {
  hull() for (x=[r,w-r], y=[r,d-r]) translate([x,y,0]) cylinder(r=r,h=h);
}
module ring(outer,inner,height) {
  difference() {
    cylinder(d=outer,h=height);
    translate([0,0,-1]) cylinder(d=inner,h=height+2);
  }
}
if(part=="washer") ring(12,4.5,2);
if(part=="spacer") ring(10,3.5,8);
if(part=="tag") difference() {
  rounded(50,19,4,2);
  translate([6,9.5,-1]) cylinder(d=5,h=4);
}
if(part=="bobbin") difference() {
  rounded(68,32,4,2.4);
  for(y=[-1,33]) hull() for(x=[18,50]) translate([x,y,-1]) cylinder(r=8,h=5);
  for(x=[6,62]) translate([x-1,19,-1]) cube([2,14,5]);
}
if(part=="bookmark") difference() {
  rounded(132,24,5,1.2);
  translate([11,12,-1]) cylinder(d=6,h=4);
  for(i=[1:6]) translate([24+i*14,12,-1]) rotate([0,0,45]) translate([-4,-4,0]) cube([8,8,4]);
}
if(part=="plant") linear_extrude(height=2)
  polygon([[0,0],[16,-6],[122,-6],[122,6],[16,6]]);
if(part=="stringing") {
  rounded(50,14,4,1.2);
  for(x=[7,43]) translate([x,7,1]) cylinder(d=6,h=25.2);
}
if(part=="stand") difference() {
  rounded(55,30,4,12);
  translate([-1,12,0]) rotate([-14,0,0]) translate([0,0,3]) cube([57,2.5,18]);
}
if(part=="tray") difference() {
  rounded(74,52,9,14);
  translate([2,2,1.6]) rounded(70,48,7,15);
}
if(part=="coaster") difference() {
  cylinder(d=95,h=4);
  translate([0,0,2.4]) cylinder(d=89,h=3);
}
if(part=="cup") difference() {
  cylinder(d=58,h=65);
  translate([0,0,2]) cylinder(d=54,h=66);
}
