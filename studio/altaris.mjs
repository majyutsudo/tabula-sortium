import * as THREE from 'three';
export function altaris({color=0xeee1bc,length=1.25}={}){
 const group=new THREE.Group(),holder=new THREE.Group(),wax=new THREE.Group();
 group.add(holder,wax);
 const brass=new THREE.MeshStandardMaterial({color:0x94713c,metalness:.83,roughness:.34});
 const dark=new THREE.MeshStandardMaterial({color:0x48351e,metalness:.75,roughness:.48});
 function lathe(parent,profile,material){const m=new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),96),material);parent.add(m);return m;}
 lathe(holder,[[0,0],[.31,0],[.34,.025],[.34,.055],[.30,.08],[.27,.09],[.24,.13],[.17,.16],[.12,.19],[.10,.24],[.11,.28],[.085,.32],[.065,.38],[.065,.65],[.10,.70],[.10,.74],[.16,.77],[.21,.80],[.22,.84],[.21,.87],[.12,.87],[.10,.82],[0,.82]],brass);
 for(const [y,r] of [[.065,.32],[.17,.16],[.29,.10],[.71,.10],[.85,.216]]){const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.009,12,96),dark);ring.rotation.x=Math.PI/2;ring.position.y=y;holder.add(ring);}
 const waxMat=new THREE.MeshPhysicalMaterial({color,roughness:.43,clearcoat:.15,transmission:.08,thickness:.12});
 const base=.84,top=base+length;
 const profile=[[0,base],[.096,base],[.10,base+.025],[.098,top-.09],[.096,top-.025],[.086,top],[.065,top-.025],[.025,top-.035],[0,top-.035]];
 const body=lathe(wax,profile,waxMat);
 const p=body.geometry.attributes.position;
 for(let i=0;i<p.count;i++){const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i));if(y>top-.1)p.setY(i,y+.012*Math.sin(a*3)+.007*Math.cos(a*7));}body.geometry.computeVertexNormals();
 for(let i=0;i<4;i++){const a=i*1.57+.3,drop=new THREE.Mesh(new THREE.SphereGeometry(.018,24,16),waxMat);drop.scale.set(1,2+i*.7,1);drop.position.set(.091*Math.cos(a),top-.09-i*.045,.091*Math.sin(a));wax.add(drop);}
 const wick=new THREE.Mesh(new THREE.CylinderGeometry(.006,.008,.065,12),new THREE.MeshStandardMaterial({color:0x21150d}));wick.position.y=top;wick.rotation.z=.15;wax.add(wick);
 const flame=new THREE.Group();flame.position.y=top+.025;group.add(flame);
 const outer=lathe(flame,[[0,0],[.027,.025],[.038,.065],[.032,.12],[.017,.18],[0,.24]],new THREE.MeshBasicMaterial({color:0xffa337,transparent:true,opacity:.72,depthWrite:false}));
 lathe(flame,[[0,0],[.019,.025],[.025,.06],[.018,.11],[0,.17]],new THREE.MeshBasicMaterial({color:0xfff3b0}));
 const light=new THREE.PointLight(0xffb76a,3.5,5,2);light.position.y=.09;flame.add(light);
 return {group,holder,wax,flame,update(t){flame.rotation.z=.045*Math.sin(t*3.1)+.025*Math.sin(t*7.3);flame.scale.set(1+.04*Math.sin(t*5),1+.06*Math.sin(t*4.1),1);light.intensity=3.5+.25*Math.sin(t*5.7);}};
}
