// Wongo card holder, millimetres. Four holders on one plate.
copies = 4;
card_length = 210;
end_clearance = 1;
inside_depth = 35;
height = 100;
wall = 1.2;
floor_thickness = 1.2;
grip_width = 48;
grip_drop = 36;
$fn = 96;

L = card_length + 2*end_clearance + 2*wall;
D = inside_depth + 2*wall;
module footprint(l,d,r) {
    offset(r=r) square([l-2*r,d-2*r],center=true);
}
module holder() {
    difference() {
        linear_extrude(height) footprint(L,D,wall+0.8);
        translate([0,0,floor_thickness])
            linear_extrude(height) footprint(L-2*wall,inside_depth,0.8);
        // A rounded grip on both faces, open all the way to the rim.
        translate([0,0,height-grip_drop+grip_width/2])
            rotate([90,0,0]) linear_extrude(D+2,center=true)
                hull() {
                    circle(d=grip_width);
                    translate([0,grip_drop,0]) circle(d=grip_width);
                }
    }
}
for(i=[0:copies-1]) translate([0,(i-(copies-1)/2)*(D+8),0]) holder();
