import * as THREE from 'three';
export function altaris({color=0xeee1bc,length=1.25}={}){
 const group=new THREE.Group(),holder=new THREE.Group(),wax=new THREE.Group();
 group.add(holder,wax);
 const noise=document.createElement('canvas');noise.width=noise.height=256;const ctx=noise.getContext('2d');let seed=19;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;ctx.fillStyle='#aaa';ctx.fillRect(0,0,256,256);for(let i=0;i<16000;i++){const v=100+Math.floor(rand()*100);ctx.fillStyle='rgb('+v+','+v+','+v+')';ctx.fillRect(rand()*256,rand()*256,1+rand()*5,1);}const patina=new THREE.CanvasTexture(noise);
 const brass=new THREE.MeshStandardMaterial({color:0x94713c,metalness:.83,roughness:.34,roughnessMap:patina,bumpMap:patina,bumpScale:.004});
 const dark=new THREE.MeshStandardMaterial({color:0x48351e,metalness:.75,roughness:.48});
 function lathe(parent,profile,material){const m=new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),96),material);parent.add(m);return m;}
 lathe(holder,[[0,0],[.31,0],[.34,.025],[.34,.055],[.30,.08],[.27,.09],[.24,.13],[.17,.16],[.12,.19],[.10,.24],[.11,.28],[.085,.32],[.065,.38],[.065,.65],[.10,.70],[.10,.74],[.16,.77],[.21,.80],[.22,.84],[.21,.87],[.12,.87],[.10,.82],[0,.82]],brass);
 for(const [y,r] of [[.065,.32],[.17,.16],[.29,.10],[.71,.10],[.85,.216]]){const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.009,12,96),dark);ring.rotation.x=Math.PI/2;ring.position.y=y;holder.add(ring);}
 const waxMat=new THREE.MeshPhysicalMaterial({color,roughness:.43,clearcoat:.15,transmission:.04,thickness:.12,emissive:0xff9c42,emissiveIntensity:.035});
 const base=.84,top=base+length;
 const profile=[[0,base],[.096,base],[.10,base+.025],[.098,top-.09],[.096,top-.025],[.086,top],[.065,top-.025],[.025,top-.035],[0,top-.035]];
 const body=lathe(wax,profile,waxMat);
 const p=body.geometry.attributes.position;
 for(let i=0;i<p.count;i++){const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i));if(y>top-.1)p.setY(i,y+.012*Math.sin(a*3)+.007*Math.cos(a*7));}body.geometry.computeVertexNormals();
 for(let i=0;i<4;i++){const a=i*1.57+.3,drop=new THREE.Mesh(new THREE.SphereGeometry(.018,24,16),waxMat);drop.scale.set(1,2+i*.7,1);drop.position.set(.091*Math.cos(a),top-.09-i*.045,.091*Math.sin(a));wax.add(drop);}
 const wick=new THREE.Mesh(new THREE.CylinderGeometry(.006,.008,.065,12),new THREE.MeshStandardMaterial({color:0x21150d}));wick.position.y=top;wick.rotation.z=.15;wax.add(wick);
 const flame=new THREE.Group();flame.position.y=top+.025;group.add(flame);
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;const c=canvas.getContext('2d');const g=c.createRadialGradient(64,150,3,64,130,105);g.addColorStop(0,'rgba(255,255,235,1)');g.addColorStop(.24,'rgba(255,240,160,.98)');g.addColorStop(.5,'rgba(255,154,45,.8)');g.addColorStop(1,'rgba(255,85,10,0)');c.save();c.translate(64,128);c.scale(.46,1);c.translate(-64,-128);c.fillStyle=g;c.fillRect(0,0,128,256);c.restore();
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));sprite.scale.set(.19,.32,1);sprite.position.y=.12;flame.add(sprite);
 const core=lathe(flame,[[0,0],[.015,.025],[.022,.06],[.016,.12],[0,.21]],new THREE.MeshBasicMaterial({color:0xfff2c4,toneMapped:false}));
 const blue=lathe(flame,[[0,0],[.019,.009],[.013,.025],[0,.035]],new THREE.MeshBasicMaterial({color:0x617ecf,transparent:true,opacity:.65}));
 const light=new THREE.PointLight(0xffb76a,8,6,2);light.position.y=.09;flame.add(light);
 return {group,holder,wax,flame,update(t){flame.rotation.z=.045*Math.sin(t*3.1)+.025*Math.sin(t*7.3);flame.scale.set(1+.04*Math.sin(t*5),1+.06*Math.sin(t*4.1),1);light.intensity=8+.45*Math.sin(t*5.7);}};
}
