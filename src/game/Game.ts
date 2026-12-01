import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { GameWorld } from './World';
import { Player } from './Player';
import { Customer } from '../characters/Customers';

type RenderLike={domElement:HTMLCanvasElement;setPixelRatio(n:number):void;setSize(w:number,h:number):void;render(s:THREE.Scene,c:THREE.Camera):void;shadowMap:{enabled:boolean;type:number};toneMapping:number;toneMappingExposure:number;outputColorSpace:string;info?:{render:{calls:number;triangles:number}};dispose():void};
export class Game {
  private renderer!:RenderLike; private camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,100); private world=new GameWorld(); private player!:Player; private keys=new Set<string>(); private mouseX=0;private mouseY=0;private locked=false;private running=false;private last=0;private fpsFrames=0;private fpsTime=0;private elapsed=120;private score=0;private carried=new Set<string>();private currentOrder=['Pão','Carne','Queijo'];private orderIndex=0;private orders=[['Pão','Carne','Queijo'],['Pão','Carne','Alface'],['Pão','Carne','Queijo','Alface'],['Pão','Queijo','Alface'],['Pão','Carne','Alface','Queijo']];private customers:Customer[]=[];private toastTimer=0;private rapierWorld:RAPIER.World|null=null;
  private prompt=document.querySelector<HTMLDivElement>('#prompt')!;private toastEl=document.querySelector<HTMLDivElement>('#toast')!;
  constructor(private root:HTMLElement){ }
  async init(){
    await RAPIER.init();this.rapierWorld=new RAPIER.World({x:0,y:-9.81,z:0});
    // Cria colliders estáticos no Rapier; o controlador do chef usa resolução cinemática para resposta imediata.
    for(const c of this.world.colliders){const body=this.rapierWorld.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation((c.minX+c.maxX)/2,1,(c.minZ+c.maxZ)/2));this.rapierWorld.createCollider(RAPIER.ColliderDesc.cuboid((c.maxX-c.minX)/2,1,(c.maxZ-c.minZ)/2),body);}
    const canvas=document.createElement('canvas');canvas.id='gameCanvas';this.root.prepend(canvas);
    this.renderer=await this.createRenderer(canvas);this.renderer.setPixelRatio(Math.min(devicePixelRatio,.9));this.renderer.setSize(innerWidth,innerHeight);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.world.scene.add(new THREE.HemisphereLight(0xe5f6ff,0x80664b,2.05));const sun=new THREE.DirectionalLight(0xffedce,3.0);sun.position.set(-7,13,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-19;sun.shadow.camera.right=19;sun.shadow.camera.top=19;sun.shadow.camera.bottom=-19;sun.shadow.bias=-.00025;this.world.scene.add(sun);
    this.player=new Player(this.world.scene);this.makeCustomers();this.makeDecor();this.bind();this.updateHud();window.addEventListener('resize',this.resize);this.running=true;this.last=performance.now();requestAnimationFrame(this.loop);
  }
  private async createRenderer(canvas:HTMLCanvasElement):Promise<RenderLike>{
    // Tenta WebGPU; se indisponível ou falhar, usa WebGL2 automaticamente.
    try{if('gpu' in navigator){const mod=await import('three/webgpu');const gpu=new mod.WebGPURenderer({canvas,antialias:true,powerPreference:'high-performance'});await gpu.init();return gpu as unknown as RenderLike;}}catch(err){console.warn('WebGPU indisponível; usando WebGL2.',err);}
    const gl=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',precision:'highp'});return gl as unknown as RenderLike;
  }
  private makeCustomers(){const colors=[0x668eae,0xd58c6d,0x9a80b6];this.customers=[new Customer(this.world.scene,9.2,1.4,colors[0]),new Customer(this.world.scene,11,5.4,colors[1]),new Customer(this.world.scene,8.5,9,colors[2])];}
  private makeDecor(){const add=(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;this.world.scene.add(m);};
    const mats=[0xf1b94d,0xe96e54,0x6d9e90].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.45}));
    for(let i=0;i<3;i++){add(new THREE.CylinderGeometry(.18,.18,.035,16),mats[i],8.8+i*.7,1.12,-.8);}
    // ceiling beams and colorful wall sign
    const beamMat=new THREE.MeshStandardMaterial({color:0x6b8c89});for(let z=-10;z<11;z+=6){add(new THREE.BoxGeometry(31,.18,.18),beamMat,0,3.85,z);}
    const sign=new THREE.Mesh(new THREE.BoxGeometry(3,.9,.16),new THREE.MeshStandardMaterial({color:0x294c4b}));sign.position.set(5,2.7,-12.55);this.world.scene.add(sign);
  }
  private bind(){window.addEventListener('keydown',e=>{this.keys.add(e.code);if(e.code==='KeyE'&&!e.repeat)this.interact();});window.addEventListener('keyup',e=>this.keys.delete(e.code));document.addEventListener('mousemove',e=>{if(this.locked){this.mouseX+=e.movementX;this.mouseY+=e.movementY;}});document.addEventListener('pointerlockchange',()=>{this.locked=document.pointerLockElement===this.renderer.domElement;if(!this.locked&&this.running&&this.elapsed>0)this.showPause();});
    document.querySelector('#startButton')!.addEventListener('click',()=>{document.querySelector('#startScreen')!.classList.add('hidden');this.renderer.domElement.requestPointerLock();});document.querySelector('#resumeButton')!.addEventListener('click',()=>{document.querySelector('#pauseScreen')!.classList.add('hidden');this.renderer.domElement.requestPointerLock();});document.querySelector('#restartButton')!.addEventListener('click',()=>location.reload());this.renderer.domElement.addEventListener('click',()=>{if(!this.locked&&this.elapsed>0&&document.querySelector('#startScreen')!.classList.contains('hidden'))this.renderer.domElement.requestPointerLock();});
  }
  private showPause(){document.querySelector('#pauseScreen')!.classList.remove('hidden');}
  private interact(){const p=this.player.group.position;let nearest=this.world.stations.map(s=>({s,d:Math.hypot(p.x-s.position.x,p.z-s.position.z)})).sort((a,b)=>a.d-b.d)[0];if(!nearest||nearest.d>2.3){this.say('Chegue mais perto de uma estação ou do balcão.');return;}const s=nearest.s;
    if(s.kind==='ingredient'){
      if(this.carried.has(s.label)){this.say(`Você já pegou ${s.label.toLowerCase()}.`);return;}this.carried.add(s.label);this.say(`${s.emoji} ${s.label} adicionado ao pedido!`);this.updateHud();
    }else{const missing=this.currentOrder.filter(item=>!this.carried.has(item));if(missing.length){this.say(`Ainda falta: ${missing.join(', ')}.`);return;}this.score+=100;this.elapsed=Math.min(150,this.elapsed+5);this.carried.clear();this.orderIndex++;this.currentOrder=this.orders[this.orderIndex%this.orders.length];this.say('Pedido entregue! +100 pontos ⭐');this.updateHud();}
  }
  private say(text:string){this.toastEl.textContent=text;this.toastEl.style.opacity='1';this.toastTimer=2.1;}
  private updateHud(){document.querySelector('#score')!.textContent=String(this.score);const phase=Math.min(5,Math.floor(this.orderIndex/2)+1);const phaseLabel=document.querySelector<HTMLElement>('.brand small');if(phaseLabel)phaseLabel.textContent=`RESTAURANTE • FASE 0${phase}`;document.querySelector('#orderItems')!.textContent=this.currentOrder.map(i=>({Pão:'🍞',Carne:'🥩',Queijo:'🧀',Alface:'🥬'} as Record<string,string>)[i]+' '+i).join('　');const done=this.currentOrder.filter(i=>this.carried.has(i)).length;document.querySelector<HTMLElement>('#orderProgress')!.style.width=`${done/this.currentOrder.length*100}%`;document.querySelector('#orderHint')!.textContent=`Ingredientes coletados: ${done}/${this.currentOrder.length}`;}
  private updatePrompt(){const p=this.player.group.position;let nearest=this.world.stations.map(s=>({s,d:Math.hypot(p.x-s.position.x,p.z-s.position.z)})).sort((a,b)=>a.d-b.d)[0];if(nearest&&nearest.d<2.3){this.prompt.textContent=`[E] ${nearest.s.kind==='counter'?'Entregar pedido':`Pegar ${nearest.s.label}`}`;this.prompt.style.opacity='1';}else{this.prompt.style.opacity='0';}}
  private resize=()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);};
  private loop=(now:number)=>{if(!this.running)return;requestAnimationFrame(this.loop);const dt=Math.min((now-this.last)/1000,.04);this.last=now;if(document.hidden)return;
    if(this.locked){this.player.update(dt,this.keys,this.mouseX,this.mouseY,this.world.colliders);this.mouseX=0;this.mouseY=0;this.elapsed-=dt;if(this.elapsed<=0){this.elapsed=0;this.endGame();}this.customers.forEach(c=>c.update(dt));this.updatePrompt();this.rapierWorld?.step();}
    this.updateCamera(dt);this.renderer.render(this.world.scene,this.camera);this.fpsFrames++;this.fpsTime+=dt;if(this.fpsTime>=.5){document.querySelector('#fps')!.textContent=String(Math.round(this.fpsFrames/this.fpsTime));this.fpsFrames=0;this.fpsTime=0;}this.toastTimer-=dt;if(this.toastTimer<=0)this.toastEl.style.opacity='0';document.querySelector('#timer')!.textContent=`${String(Math.floor(this.elapsed/60)).padStart(2,'0')}:${String(Math.floor(this.elapsed%60)).padStart(2,'0')}`;
  };
  private updateCamera(dt:number){const p=this.player.group.position;const yaw=this.player.yaw;const offset=new THREE.Vector3(Math.sin(yaw)*5.8,3.15,Math.cos(yaw)*5.8);const target=p.clone().add(new THREE.Vector3(0,1.25,0));const desired=target.clone().add(offset);this.camera.position.lerp(desired,1-Math.exp(-6*dt));const look=target.clone().add(new THREE.Vector3(-Math.sin(yaw)*.25,.3,-Math.cos(yaw)*.25));this.camera.lookAt(look);}
  private endGame(){this.running=false;document.exitPointerLock();document.querySelector('#finalScore')!.textContent=`Você fez ${this.score} pontos neste turno.`;document.querySelector('#endScreen')!.classList.remove('hidden');}
}
