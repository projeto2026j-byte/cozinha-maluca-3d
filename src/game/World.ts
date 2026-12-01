import * as THREE from 'three';
export type Station = { id:string; label:string; emoji:string; position:THREE.Vector3; color:number; kind:'ingredient'|'counter' };
export class GameWorld {
  scene = new THREE.Scene();
  stations: Station[] = [];
  colliders: {minX:number;maxX:number;minZ:number;maxZ:number}[] = [];
  constructor(){ this.scene.background=new THREE.Color(0x9cc8d7); this.scene.fog=new THREE.Fog(0x9cc8d7,18,42); this.build(); }
  private mat(color:number,roughness=0.82){return new THREE.MeshStandardMaterial({color,roughness});}
  private box(name:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,collide=true,r=0.12){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),this.mat(color));mesh.name=name;mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;this.scene.add(mesh);
    if(collide)this.colliders.push({minX:x-sx/2-r,maxX:x+sx/2+r,minZ:z-sz/2-r,maxZ:z+sz/2+r});return mesh;
  }
  private rounded(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),this.mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;this.scene.add(m);return m;}
  private build(){
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(32,26),this.mat(0xe8d9bc));floor.rotation.x=-Math.PI/2;floor.position.y=-.04;floor.receiveShadow=true;this.scene.add(floor);
    // floor tile accents, instanced to keep draw calls low
    const tileGeo=new THREE.BoxGeometry(1.95,.025,1.95);const tileMat=this.mat(0xd9c7a8);const tiles=new THREE.InstancedMesh(tileGeo,tileMat,16*13);let n=0;const dummy=new THREE.Object3D();
    for(let x=-15;x<16;x+=2)for(let z=-12;z<13;z+=2){dummy.position.set(x,-.02,z);dummy.updateMatrix();tiles.setMatrixAt(n++,dummy.matrix);}tiles.count=n;tiles.receiveShadow=true;this.scene.add(tiles);
    // perimeter walls
    this.box('back wall',0,2,-13,32,4,.5,0x79aeb2,true,0);this.box('left wall',-16,2,0,.5,4,26,0x86b9b5,true,0);this.box('right wall',16,2,0,.5,4,26,0x86b9b5,true,0);
    this.box('window sill',-8,1.35,-12.65,5,.18,.25,0xf3e8d1,false);this.box('window frame',-8,2.4,-12.65,5,.12,.25,0xf7f0df,false);
    for(let i=0;i<3;i++){this.box('window mullion',-9.7+i*1.7,2.05,-12.55,.1,1.25,.15,0xf7f0df,false);}
    // kitchen island / prep counter
    this.box('prep counter',-5,.62,-5.5,8,1.2,1.6,0x9b6044);this.box('prep top',-5,1.28,-5.5,8.15,.16,1.72,0xf0d9b5,false);
    this.box('service counter',5,.62,-7.7,7,1.2,1.5,0x9b6044);this.box('service top',5,1.28,-7.7,7.15,.16,1.65,0xf3d8ad,false);
    // station display props
    const stationData:[string,string,number,number,number,number][]=[['Pão','🍞',-8,-5.5,0xd99a4c,0],['Carne','🥩',-5.5,-5.5,0xb94b42,1],['Queijo','🧀',-3,-5.5,0xf4c84f,2],['Alface','🥬',-1,-5.5,0x68a95a,3]];
    stationData.forEach(([label,emoji,x,z,color,i])=>{const stationZ=-4.25;this.stations.push({id:String(i),label,emoji,position:new THREE.Vector3(x,1.55,stationZ),color,kind:'ingredient'});this.makeFood(x,1.52,stationZ,color,i);});
    this.stations.push({id:'serve',label:'Balcão de entrega',emoji:'📦',position:new THREE.Vector3(5,1.5,-6.65),color:0xf5b942,kind:'counter'});
    // dining tables and chairs
    for(let i=0;i<3;i++){
      const z=-1+i*4.1;const x=8.2;
      this.box('table leg',x,0.45,z,.18,.9,.18,0x855239,false);this.box('table leg',x+2,0.45,z,.18,.9,.18,0x855239,false);this.box('table leg',x,0.45,z+1.3,.18,.9,.18,0x855239,false);this.box('table leg',x+2,0.45,z+1.3,.18,.9,.18,0x855239,false);
      this.box('table',x+1,1,z+.65,2.35,.18,1.7,0xf0c77f,true,.2);
      this.box('chair',x+.35,.48,z+2,.8,.9,.22,0x5e8f84,true,.12);this.box('chair',x+1.65,.48,z+2,.8,.9,.22,0x5e8f84,true,.12);
    }
    // decorative kitchen equipment
    this.box('fridge',-13,1.35,-8,1.6,2.7,1.5,0xdce4e5,true,.12);this.box('fridge handle',-12.35,1.35,-7.2,.08,.8,.08,0x7b8d91,false);
    this.box('oven',-13,.75,-3,1.8,1.5,1.5,0x414b55,true,.12);this.box('oven glass',-13,.72,-2.22,1.25,.72,.06,0x202b35,false);
    this.box('shelf',-12,2.3,-11,4,.16,.7,0x956747,false);for(let i=0;i<4;i++)this.makeJar(-13.4+i*.9,2.65,-11, [0xd76b53,0x73a9a0,0xe5bd63,0x9b83bd][i]);
    // lighting fixtures
    for(const [x,z] of [[-7,-2],[2,-2],[10,-4],[-7,-10],[7,-10]] as number[][]){const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.18,.22,.12,12),this.mat(0xffe2a0));lamp.position.set(x,3.55,z);this.scene.add(lamp);}
    // boundary collision limits are also enforced by player
  }
  private makeFood(x:number,y:number,z:number,color:number,index:number){
    const geo=index===0?new THREE.SphereGeometry(.34,16,10):index===1?new THREE.CylinderGeometry(.32,.32,.13,16):index===2?new THREE.BoxGeometry(.62,.1,.5):new THREE.SphereGeometry(.3,12,8);
    const m=new THREE.Mesh(geo,this.mat(color));m.position.set(x,y,z);m.scale.y=index===0?.65:1;m.castShadow=true;m.receiveShadow=true;this.scene.add(m);
    if(index===0){const cap=new THREE.Mesh(new THREE.SphereGeometry(.33,16,8),this.mat(0xe8b96b));cap.scale.set(1,.45,1);cap.position.set(x,y+.13,z);m.add(cap);}
    if(index===3){for(let k=0;k<3;k++){const leaf=new THREE.Mesh(new THREE.SphereGeometry(.2,10,8),this.mat(0x78b95f));leaf.scale.set(1,.3,.7);leaf.position.set((k-1)*.13,.12,(k%2)*.12);m.add(leaf);}}
  }
  private makeJar(x:number,y:number,z:number,color:number){const m=new THREE.Mesh(new THREE.CylinderGeometry(.16,.19,.5,12),this.mat(color));m.position.set(x,y,z);m.castShadow=true;this.scene.add(m);}
}
