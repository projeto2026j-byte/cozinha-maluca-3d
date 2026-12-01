import * as THREE from 'three';
export class Customer {
  group=new THREE.Group(); patience=100; private phase=Math.random()*6; private baseY=0;
  constructor(scene:THREE.Scene,x:number,z:number,color:number){const m=(c:number)=>new THREE.MeshStandardMaterial({color:c,roughness:.86});
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(.31,.48,4,8),m(color));body.position.y=.82;body.castShadow=true;this.group.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.29,14,10),m(0xe9b78f));head.position.y=1.55;head.castShadow=true;this.group.add(head);
    const hair=new THREE.Mesh(new THREE.SphereGeometry(.3,12,8),m(0x47342b));hair.scale.set(1,.45,1);hair.position.set(0,1.72,-.02);this.group.add(hair);
    const eyeMat=m(0x242b32);for(const xx of [-.1,.1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.03,8,6),eyeMat);eye.position.set(xx,1.57,.26);this.group.add(eye);}
    this.group.position.set(x,0,z);scene.add(this.group);
  }
  update(dt:number){this.phase+=dt;this.group.position.y=Math.sin(this.phase*2)*.025;}
}
