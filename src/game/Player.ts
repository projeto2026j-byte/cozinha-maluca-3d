import * as THREE from 'three';
export class Player {
  group=new THREE.Group(); velocity=new THREE.Vector3(); yaw=0; pitch=-.12; held: string|null=null; private body:THREE.Group; private legs:THREE.Mesh[]=[]; private arms:THREE.Mesh[]=[]; private walk=0;
  constructor(private scene:THREE.Scene){this.body=new THREE.Group();this.group.add(this.body);this.build();this.group.position.set(0,0,3);scene.add(this.group);}
  private build(){const mat=(c:number)=>new THREE.MeshStandardMaterial({color:c,roughness:.82});
    const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.58,4,8),mat(0xf2f0e7));torso.position.y=1.15;torso.castShadow=true;this.body.add(torso);
    const apron=new THREE.Mesh(new THREE.BoxGeometry(.53,.62,.12),mat(0x3c8b85));apron.position.set(0,1.08,-.27);apron.castShadow=true;this.body.add(apron);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.31,16,12),mat(0xf0bd91));head.position.y=1.85;head.castShadow=true;this.body.add(head);
    const hat=new THREE.Mesh(new THREE.CylinderGeometry(.25,.28,.32,12),mat(0xffffff));hat.position.y=2.17;hat.castShadow=true;this.body.add(hat);const puff=new THREE.Mesh(new THREE.SphereGeometry(.25,12,8),mat(0xffffff));puff.position.y=2.34;this.body.add(puff);
    const eyeMat=mat(0x28323a);for(const x of [-.11,.11]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.035,8,8),eyeMat);eye.position.set(x,1.88,-.28);this.body.add(eye);}
    for(const x of [-.18,.18]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.48,3,6),mat(0x33465c));leg.position.set(x,.43,0);leg.castShadow=true;this.body.add(leg);this.legs.push(leg);const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.42,3,6),mat(0xf0bd91));arm.position.set(x*.0+x*.0+(x<0?-.42:.42),1.28,0);arm.rotation.z=x<0?-.2:.2;arm.castShadow=true;this.body.add(arm);this.arms.push(arm);}
  }
  update(dt:number,keys:Set<string>,mouseX:number,mouseY:number,colliders:{minX:number;maxX:number;minZ:number;maxZ:number}[]){
    this.yaw-=mouseX*.0022;this.pitch=THREE.MathUtils.clamp(this.pitch-mouseY*.0015,-.42,.28);
    const forward=new THREE.Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw));const right=new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));const dir=new THREE.Vector3();
    if(keys.has('KeyW'))dir.add(forward);if(keys.has('KeyS'))dir.sub(forward);if(keys.has('KeyD'))dir.add(right);if(keys.has('KeyA'))dir.sub(right);if(dir.lengthSq()>0)dir.normalize();
    const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?6.2:4.1;const old=this.group.position.clone();this.group.position.x+=dir.x*speed*dt;this.group.position.z+=dir.z*speed*dt;
    this.group.position.x=THREE.MathUtils.clamp(this.group.position.x,-14.9,14.9);this.group.position.z=THREE.MathUtils.clamp(this.group.position.z,-11.8,11.8);
    const radius=.42;for(const c of colliders){const px=THREE.MathUtils.clamp(this.group.position.x,c.minX,c.maxX),pz=THREE.MathUtils.clamp(this.group.position.z,c.minZ,c.maxZ);const dx=this.group.position.x-px,dz=this.group.position.z-pz;if(dx*dx+dz*dz<radius*radius){const ox=old.x-px,oz=old.z-pz;if(Math.abs(ox)>Math.abs(oz))this.group.position.z=old.z;else this.group.position.x=old.x;}}
    if(dir.lengthSq()>.01){this.body.rotation.y=0;this.group.rotation.y=this.yaw;this.walk+=dt*speed*2.8;this.legs[0].rotation.x=Math.sin(this.walk)*.65;this.legs[1].rotation.x=-Math.sin(this.walk)*.65;this.arms[0].rotation.x=-Math.sin(this.walk)*.45;this.arms[1].rotation.x=Math.sin(this.walk)*.45;}else{this.legs.forEach(l=>l.rotation.x=THREE.MathUtils.damp(l.rotation.x,0,8,dt));this.arms.forEach(a=>a.rotation.x=THREE.MathUtils.damp(a.rotation.x,0,8,dt));}
  }
}
