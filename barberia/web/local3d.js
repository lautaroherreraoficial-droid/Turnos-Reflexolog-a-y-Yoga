// Escena 3D del local, sacada del "Mapa 3D Barberia Dumme". Es solo la portada de la pagina
// de clientes: si el celular no puede con el 3D, la pagina funciona igual sin esto.
// Necesita three.js r128 cargado como window.THREE.
var TEMA = {id:'real', name:'Como está hoy', note:'Paredes negras, piso calcáreo y vitrales', pattern:'tiles', wallPattern:'plain',
   floorA:'#d6d6d2', floorB:'#8b8c89', wall:'#26272b', wallLow:'#26272b', trim:'#121315', wood:'#6b3a1f', top:'#3a2416',
   leather:'#151517', cushion:'#2e2e33', metal:'#c9cdd3', accent:'#d81e4f', frame:'#131416', sign:'#0f1012', signText:'#cfcfcf'};

function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function hexRgb(h){ var n=parseInt(h.slice(1),16); return [n>>16&255, n>>8&255, n&255]; }
function mix(a,b,t){ var A=hexRgb(a),B=hexRgb(b); return 'rgb('+Math.round(A[0]+(B[0]-A[0])*t)+','+Math.round(A[1]+(B[1]-A[1])*t)+','+Math.round(A[2]+(B[2]-A[2])*t)+')'; }
function rr(g,x,y,w,h,r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }


export function montarLocal(stage, canvas){
  var THREE = window.THREE;
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  var ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(35, 1, 0.5, 200);
  var root = new THREE.Group(); scene.add(root);

  /* luces */
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x2a2420, 0.55));
  scene.add(new THREE.AmbientLight(0xffffff, 0.12));
  var sun = new THREE.DirectionalLight(0xfff1dc, 0.85);
  sun.position.set(5, 10, 6);
  sun.castShadow = true;
  var sm = window.innerWidth > 900 ? 2048 : 1024;
  sun.shadow.mapSize.set(sm, sm);
  var sc = sun.shadow.camera; sc.left=-4.5; sc.right=4.5; sc.top=4.5; sc.bottom=-4.5; sc.near=1; sc.far=40;
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  [[0.15,2.15,-0.65,0.7,0xeef2ff],[1.2,1.5,-1.65,0.45,0xffd9a8],[0.15,1.5,-1.75,0.3,0xeef2ff],[-1.0,2.2,0.5,0.3,0xffd9a8]].forEach(function(p){
    var l = new THREE.PointLight(p[4], p[3], 4, 2); l.position.set(p[0],p[1],p[2]); scene.add(l);
  });

  /* materiales */
  function std(c,o){ var m = new THREE.MeshStandardMaterial({color:c, roughness:0.8, metalness:0}); if(o) for(var k in o) m[k]=o[k]; return m; }
  var MAT = {
    base:std('#1a1d24',{roughness:1}), sidewalk:std('#3a3e47',{roughness:1}),
    floor:std('#ffffff',{roughness:0.85}), wallL:std('#ffffff'), wallB:std('#ffffff'),
    wallLow:std('#ffffff'), trim:std('#ffffff',{roughness:0.5}), wood:std('#ffffff',{roughness:0.7}), top:std('#ffffff',{roughness:0.45}),
    leather:std('#ffffff',{roughness:0.45}), cushion:std('#ffffff',{roughness:0.9}), metal:std('#ffffff',{roughness:0.35,metalness:0.3}),
    accent:std('#ffffff',{roughness:0.5}), frame:std('#ffffff',{roughness:0.5,metalness:0.2}),
    glass:std('#bcd7ee',{transparent:true,opacity:0.16,roughness:0.05,depthWrite:false}),
    mirror:std('#a9bccb',{roughness:0.12,metalness:0.2}),
    dark:std('#15171c',{roughness:0.5}), white:std('#eceae4',{roughness:0.6}),
    plant:std('#3f7a4a',{roughness:0.9}), plant2:std('#55935c',{roughness:0.9}), pot:std('#2a2d33'),
    card:std('#b48a5c',{roughness:0.95}), barbicide:std('#3fa7d6',{transparent:true,opacity:0.75,roughness:0.1}),
    skin:std('#e2c4a6'), pants:std('#2a2f3a'), cliente:std('#6db3ff',{roughness:0.6}), barber:std('#1d1f24'),
    prodA:std('#e9e4d8'), prodB:std('#1f1f22'), prodC:std('#b8742f',{roughness:0.3}), prodD:std('#7f8c8d'), towel:std('#d9dde3',{roughness:1}),
    sheet:std('#b8c0c8',{transparent:true,opacity:0.35,roughness:0.05,metalness:0.3,depthWrite:false}),
    glass2:std('#cfe3ea',{transparent:true,opacity:0.4,roughness:0.05}),
    brass:std('#b08d57',{roughness:0.4,metalness:0.4}), denim:std('#5d7fa8',{roughness:1}),
    blueCan:std('#3a7bd5',{roughness:0.4}), green:std('#2f8f5b',{roughness:0.5}),
    led:new THREE.MeshBasicMaterial({color:'#f4f6ff', toneMapped:false}),
    shade:std('#cbbd9f',{roughness:0.9}), mat:std('#54565b',{roughness:1}),
    red:std('#c8202c',{roughness:0.35}), amber:std('#8a4b12',{roughness:0.25})
  };
  var ROLES = ['wallLow','trim','wood','top','leather','cushion','metal','accent','frame'];

  var ZC = null; // zona actual mientras se construye
  function tag(m){ m.castShadow=true; m.receiveShadow=true; if(ZC) m.userData.zone=ZC; return m; }
  function box(w,h,d,mat,x,y,z,parent){ var m=tag(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat)); m.position.set(x,y,z); (parent||root).add(m); return m; }
  function cyl(rt,rb,h,mat,x,y,z,parent,seg){ var m=tag(new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||20),mat)); m.position.set(x,y,z); (parent||root).add(m); return m; }
  function sph(r,mat,x,y,z,parent){ var m=tag(new THREE.Mesh(new THREE.SphereGeometry(r,18,14),mat)); m.position.set(x,y,z); (parent||root).add(m); return m; }
  function canvasTex(w,h,draw){
    var c=document.createElement('canvas'); c.width=w; c.height=h; var g=c.getContext('2d'); draw(g,w,h);
    var t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=ANISO;
    t.__c = {g:g, w:w, h:h, draw:draw};
    return t;
  }
  function redraw(t){ var u=t.__c; if(!u) return; u.g.clearRect(0,0,u.w,u.h); u.draw(u.g,u.w,u.h); t.needsUpdate=true; }
  function screen(tex,w,h,x,y,z,ry,parent){
    var m=new THREE.Mesh(new THREE.PlaneGeometry(w,h), new THREE.MeshBasicMaterial({map:tex, toneMapped:false}));
    m.position.set(x,y,z); m.rotation.y=ry||0; if(ZC) m.userData.zone=ZC; (parent||root).add(m); return m;
  }
  var FD = '"Barlow Condensed","Arial Narrow",sans-serif', FB = 'Barlow,system-ui,sans-serif';

  var THEME = TEMA;
  /* cartel de la pizarra y de la comoda */
  var qrTex = canvasTex(300,400,function(g,w,h){
    g.fillStyle='#14161b'; g.fillRect(0,0,w,h);
    g.strokeStyle='#d6a84c'; g.lineWidth=6; g.strokeRect(16,16,w-32,h-32);
    g.fillStyle='#f3efe4'; g.textAlign='center'; g.font='700 62px '+FD;
    g.fillText('RESERVÁ',w/2,170); g.fillText('TU TURNO',w/2,240);
  });

  /* ---- base y patio ---- */
  box(4.6,0.5,6.6,MAT.base,0,-0.26,0.6).castShadow=false;
  box(4.6,0.04,1.68,MAT.sidewalk,0,0.0,2.96).castShadow=false;
  sph(0.38,MAT.plant,-1.75,0.3,3.25); sph(0.28,MAT.plant2,-1.45,0.25,3.5);
  sph(0.4,MAT.plant,1.8,0.32,3.2); sph(0.26,MAT.plant2,1.95,0.22,2.55);
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(3,4), MAT.floor);
  floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; root.add(floor);

  function glassMat(tex, op){ return new THREE.MeshBasicMaterial({map:tex, transparent:true, opacity:op==null?1:op, side:THREE.DoubleSide, depthWrite:false, toneMapped:false}); }
  function plane(w,h,mat,x,y,z,rx,ry,parent){ var m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat); m.position.set(x,y,z); m.rotation.set(rx||0,ry||0,0); if(ZC) m.userData.zone=ZC; (parent||root).add(m); return m; }

  /* ---- paredes negras (izquierda y fondo) ---- */
  box(0.12,2.6,4.24,MAT.wallL,-1.56,1.3,0);
  box(3.24,2.6,0.12,MAT.wallB,0,1.3,-2.06);
  box(0.16,0.05,4.28,MAT.trim,-1.56,2.625,0);
  box(3.28,0.05,0.16,MAT.trim,0,2.625,-2.06);

  /* ---- lateral derecho: ventanal con persiana ---- */
  box(0.12,0.5,4.24,MAT.wallLow,1.56,0.25,0);
  [-2.0,-0.7,0.6,2.0].forEach(function(z){ box(0.08,2.1,0.08,MAT.frame,1.56,1.55,z); });
  box(0.1,0.1,4.24,MAT.frame,1.56,2.6,0);
  var blindTex = canvasTex(64,256,function(g,w,h){
    for (var y=0;y<h;y+=32){ g.fillStyle='rgba(238,238,234,0.9)'; g.fillRect(0,y,w,16); g.fillStyle='rgba(238,238,234,0.28)'; g.fillRect(0,y+16,w,16); }
  });
  blindTex.wrapS = blindTex.wrapT = THREE.RepeatWrapping; blindTex.repeat.set(4,1.6);
  plane(3.95,2.05,glassMat(blindTex,0.55),1.53,1.55,0,0,-Math.PI/2);

  /* ---- frente: vitral con puerta ---- */
  var vitralTex = canvasTex(648,520,function(g,w,h){
    var cw=54, ch=52, r, c, x, y;
    for (r=0;r*ch<h;r++) for (c=0;c*cw<w;c++){
      x=c*cw; y=r*ch;
      if (y < 80) g.fillStyle = (c%2) ? 'rgba(23,163,152,0.78)' : 'rgba(60,196,181,0.7)';
      else if (c===Math.floor(w/cw)-1 || c===0) g.fillStyle = 'rgba(227,163,38,0.72)';
      else if ((r+c)%3===0) g.fillStyle = 'rgba(88,184,79,0.68)';
      else g.fillStyle = 'rgba(238,241,234,0.36)';
      g.fillRect(x,y,cw,ch);
    }
    for (r=1;r*ch<h;r++) for (c=1;c*cw<w;c++){ if ((r+c)%2===0 && r*ch>80){ g.fillStyle='rgba(199,127,174,0.85)'; g.fillRect(c*cw-8,r*ch-8,16,16); } }
    g.strokeStyle='rgba(14,14,16,0.95)'; g.lineWidth=5;
    for (c=0;c*cw<=w;c++){ g.beginPath(); g.moveTo(c*cw,0); g.lineTo(c*cw,h); g.stroke(); }
    for (r=0;r*ch<=h;r++){ g.beginPath(); g.moveTo(0,r*ch); g.lineTo(w,r*ch); g.stroke(); }
    g.lineWidth=10; g.beginPath(); g.moveTo(0,80); g.lineTo(w,80); g.stroke();
    g.clearRect(134,80,180,h-80);
  });
  plane(3.24,2.6,glassMat(vitralTex),0,1.3,2.06);
  [-1.6,-0.95,-0.05,0.75,1.6].forEach(function(x){ box(0.07,2.6,0.08,MAT.frame,x,1.3,2.06); });
  box(3.24,0.08,0.1,MAT.frame,0,2.6,2.06);
  box(0.9,0.06,0.08,MAT.frame,-0.5,2.2,2.06);
  box(0.67,0.06,0.1,MAT.frame,-1.285,0.03,2.06); box(1.67,0.06,0.1,MAT.frame,0.785,0.03,2.06);
  // puerta negra con vitral, abierta hacia adentro
  var doorTex = canvasTex(180,220,function(g,w,h){
    var cols=3, rows=4, cw=w/cols, ch=h/rows;
    for (var r=0;r<rows;r++) for (var c=0;c<cols;c++){ g.fillStyle = (r+c)%2 ? 'rgba(88,184,79,0.7)' : 'rgba(238,241,234,0.4)'; g.fillRect(c*cw,r*ch,cw,ch); }
    g.fillStyle='rgba(199,127,174,0.85)'; for (var i=1;i<cols;i++) for (var j=1;j<rows;j++) g.fillRect(i*cw-7,j*ch-7,14,14);
    g.strokeStyle='rgba(14,14,16,0.95)'; g.lineWidth=6; g.strokeRect(0,0,w,h);
    for (i=1;i<cols;i++){ g.beginPath(); g.moveTo(i*cw,0); g.lineTo(i*cw,h); g.stroke(); }
    for (j=1;j<rows;j++){ g.beginPath(); g.moveTo(0,j*ch); g.lineTo(w,j*ch); g.stroke(); }
  });
  var door = new THREE.Group(); door.position.set(-0.05,0,2.06); door.rotation.y = -1.5; root.add(door);
  box(0.88,1.0,0.04,MAT.frame,-0.45,0.52,0,door);
  plane(0.84,1.12,glassMat(doorTex),-0.45,1.6,0,0,0,door);
  box(0.04,2.18,0.05,MAT.frame,-0.02,1.09,0,door); box(0.04,2.18,0.05,MAT.frame,-0.88,1.09,0,door);
  box(0.88,0.05,0.05,MAT.frame,-0.45,2.16,0,door); box(0.88,0.05,0.05,MAT.frame,-0.45,1.04,0,door);
  box(0.03,0.15,0.04,MAT.metal,-0.8,1.0,0.04,door);

  /* ---- techo vidriado con el óvalo rojo ---- */
  var S = 150;
  var roofTex = canvasTex(Math.round(3.24*S),Math.round(4.24*S),function(g,w,h){
    function cx(x){ return (x+1.62)*S; } function cz(z){ return (z+2.12)*S; }
    g.fillStyle='rgba(232,238,244,0.10)'; g.fillRect(0,0,w,h);
    g.fillStyle='rgba(228,168,38,0.55)'; g.fillRect(cx(1.15),0,cx(1.45)-cx(1.15),h);
    g.strokeStyle='rgba(14,14,16,0.9)'; g.lineWidth=3;
    for (var z=-2.1; z<2.12; z+=0.45){ g.beginPath(); g.moveTo(cx(1.15),cz(z)); g.lineTo(cx(1.45),cz(z)); g.stroke(); }
    var ex=cx(0), ey=cz(-0.55), rx=1.15*S, ry=1.25*S;
    g.save(); g.beginPath(); g.ellipse(ex,ey,rx,ry,0,0,Math.PI*2); g.clip();
    g.fillStyle='rgba(245,238,225,0.30)'; g.fillRect(0,0,w,h);
    g.strokeStyle='rgba(14,14,16,0.8)'; g.lineWidth=3;
    for (var gx=ex-rx; gx<ex+rx; gx+=0.32*S){ g.beginPath(); g.moveTo(gx,ey-ry); g.lineTo(gx+0.25*S,ey+ry); g.stroke(); }
    for (var gy=ey-ry; gy<ey+ry; gy+=0.32*S){ g.beginPath(); g.moveTo(ex-rx,gy); g.lineTo(ex+rx,gy+0.2*S); g.stroke(); }
    g.restore();
    g.beginPath(); g.ellipse(ex,ey,rx-14,ry-14,0,0,Math.PI*2); g.lineWidth=26; g.strokeStyle='rgba(214,30,79,0.82)'; g.stroke();
    g.lineWidth=3; g.strokeStyle='rgba(14,14,16,0.95)';
    g.beginPath(); g.ellipse(ex,ey,rx,ry,0,0,Math.PI*2); g.stroke();
    g.beginPath(); g.ellipse(ex,ey,rx-28,ry-28,0,0,Math.PI*2); g.stroke();
    g.strokeStyle='rgba(16,16,18,0.96)'; g.lineWidth=9;
    [-1.06,0,1.06].forEach(function(z){ g.beginPath(); g.moveTo(0,cz(z)); g.lineTo(w,cz(z)); g.stroke(); });
    [-0.8,0.8].forEach(function(x){ g.beginPath(); g.moveTo(cx(x),0); g.lineTo(cx(x),h); g.stroke(); });
    g.lineWidth=14; g.strokeRect(0,0,w,h);
  });
  var roof = plane(3.24,4.24,glassMat(roofTex),0,2.64,0,-Math.PI/2,0);
  roof.renderOrder = 2;

  /* ---- aire, lámina, perchero y espejo de entrada ---- */
  box(0.24,0.3,0.9,MAT.white,-1.38,2.32,0.6); box(0.02,0.04,0.8,MAT.dark,-1.255,2.2,0.6);
  var rod1 = cyl(0.02,0.02,1.62,MAT.wood,-1.47,2.1,0.25); rod1.rotation.x=Math.PI/2;
  var rod2 = cyl(0.015,0.015,1.58,MAT.wood,-1.47,1.0,0.25); rod2.rotation.x=Math.PI/2;
  box(0.01,1.08,1.55,MAT.sheet,-1.47,1.55,0.25).castShadow=false;

  /* ---- Z2 sillón de espera ---- */
  ZC = 2;
  box(0.78,0.36,1.5,MAT.cushion,-1.11,0.24,0.3);
  box(0.6,0.1,0.72,MAT.cushion,-1.02,0.47,-0.06); box(0.6,0.1,0.72,MAT.cushion,-1.02,0.47,0.66);
  box(0.2,0.5,1.5,MAT.cushion,-1.4,0.66,0.3);
  box(0.78,0.5,0.14,MAT.cushion,-1.11,0.31,-0.52); box(0.78,0.5,0.14,MAT.cushion,-1.11,0.31,1.12);
  box(0.42,0.02,0.42,MAT.glass2,-1.05,0.5,1.42).castShadow=false;
  box(0.4,0.015,0.4,MAT.glass2,-1.05,0.15,1.42).castShadow=false;
  [[-1.25,1.22],[-0.85,1.22],[-1.25,1.62],[-0.85,1.62]].forEach(function(p){ box(0.02,0.5,0.02,MAT.brass,p[0],0.25,p[1]); });
  cyl(0.17,0.19,0.04,MAT.frame,-1.3,0.02,1.82); cyl(0.022,0.022,1.75,MAT.frame,-1.3,0.9,1.82);
  for (var hk=0; hk<4; hk++){ var hb=box(0.16,0.02,0.02,MAT.frame,-1.3+Math.cos(hk*Math.PI/2)*0.07,1.68,1.82+Math.sin(hk*Math.PI/2)*0.07); hb.rotation.y=-hk*Math.PI/2; }
  box(0.16,0.62,0.05,MAT.denim,-1.22,1.3,1.86);
  box(0.03,0.78,0.52,MAT.wood,-1.485,1.55,1.5); box(0.01,0.68,0.42,MAT.mirror,-1.468,1.55,1.5);

  /* ---- Z3 heladera de bebidas ---- */
  ZC = 3;
  box(0.45,0.32,0.5,MAT.wood,-1.27,0.5,-0.8);
  box(0.01,0.02,0.44,MAT.dark,-1.045,0.5,-0.8);
  [[-1.46,-0.6],[-1.08,-0.6],[-1.46,-1.0],[-1.08,-1.0]].forEach(function(p){ cyl(0.018,0.012,0.34,MAT.wood,p[0],0.17,p[1]); });
  box(0.45,0.62,0.48,MAT.white,-1.27,0.97,-0.8);
  var drinksTex = canvasTex(200,270,function(g,w,h){
    g.fillStyle='#dfe7ec'; g.fillRect(0,0,w,h);
    var cols=['#2f9e48','#1e1f22','#2a6fd6','#c43a32','#b9bec4','#8a4b12','#2f9e48','#e0a62a'];
    var rz = mulberry32(9);
    [70,150,230].forEach(function(base){
      g.fillStyle='#aab3ba'; g.fillRect(14,base+2,w-28,4);
      for (var x=20; x<w-30; x+=24){ var hh = 36+rz()*22; g.fillStyle=cols[Math.floor(rz()*cols.length)]; g.fillRect(x,base-hh,18,hh); }
    });
    g.strokeStyle='#6e767d'; g.lineWidth=12; g.strokeRect(0,0,w,h);
  });
  plane(0.42,0.56,new THREE.MeshBasicMaterial({map:drinksTex, toneMapped:false}),-1.043,0.97,-0.8,0,Math.PI/2);
  var jbl = cyl(0.06,0.06,0.2,MAT.dark,-1.27,1.34,-0.9); jbl.rotation.x=Math.PI/2;
  box(0.1,0.12,0.08,MAT.accent,-1.32,1.34,-0.66);

  /* ---- Z6 cómoda (QR de cobro) ---- */
  ZC = 6;
  box(0.45,0.78,0.65,MAT.wood,-1.27,0.43,-1.47);
  box(0.48,0.03,0.68,MAT.top,-1.27,0.835,-1.47);
  [0.68,0.48,0.28].forEach(function(y){ box(0.01,0.02,0.6,MAT.dark,-1.04,y,-1.47); });
  cyl(0.1,0.08,0.18,MAT.pot,-1.32,0.94,-1.64);
  sph(0.2,MAT.plant,-1.32,1.15,-1.64); sph(0.14,MAT.plant2,-1.2,1.25,-1.55); sph(0.13,MAT.plant,-1.42,1.22,-1.75);
  sph(0.05,MAT.brass,-1.18,0.9,-1.4);
  var qrStand = new THREE.Group(); qrStand.position.set(-1.12,0.95,-1.3); root.add(qrStand);
  box(0.02,0.2,0.15,MAT.white,0,0,0,qrStand);
  plane(0.13,0.17,new THREE.MeshBasicMaterial({map:qrTex, toneMapped:false}),0.012,0,0,0,Math.PI/2,qrStand);

  /* ---- Z5 espejo y mesa de trabajo ---- */
  ZC = 5;
  box(1.2,0.04,0.45,MAT.top,0.15,0.8,-1.77);
  box(1.14,0.12,0.4,MAT.wood,0.15,0.72,-1.77);
  [[-0.41,-1.96],[0.71,-1.96],[-0.41,-1.58],[0.71,-1.58]].forEach(function(p){ box(0.05,0.66,0.05,MAT.wood,p[0],0.33,p[1]); });
  var rpr = mulberry32(21), PR = [MAT.prodA,MAT.prodB,MAT.blueCan,MAT.prodD,MAT.green];
  for (var px=-0.32; px<0.62; px+=0.11){ var ph=0.14+rpr()*0.16; cyl(0.03,0.032,ph,PR[Math.floor(rpr()*PR.length)],px,0.82+ph/2,-1.88+rpr()*0.08); }
  box(0.95,1.05,0.02,MAT.mirror,0.15,1.45,-1.985);
  box(0.035,1.0,0.03,MAT.led,-0.47,1.45,-1.975); box(0.035,1.0,0.03,MAT.led,0.77,1.45,-1.975);
  var signTex = canvasTex(512,160,drawSign);
  function drawSign(g,w,h){
    g.clearRect(0,0,w,h);
    rr(g,16,22,w-32,h-44,40); g.fillStyle=THEME.sign; g.fill();
    g.lineWidth=3; g.strokeStyle=THEME.signText; g.globalAlpha=0.5; rr(g,28,34,w-56,h-68,30); g.stroke(); g.globalAlpha=1;
    g.fillStyle=THEME.signText; g.font='700 64px '+FD; g.textBaseline='middle';
    var txt='BARBERSHOP', sp=6, tw=0, i;
    for (i=0;i<txt.length;i++) tw+=g.measureText(txt[i]).width+(i<txt.length-1?sp:0);
    var x=(w-tw)/2;
    for (i=0;i<txt.length;i++){ g.fillText(txt[i],x,h/2+3); x+=g.measureText(txt[i]).width+sp; }
  }
  plane(0.95,0.3,new THREE.MeshBasicMaterial({map:signTex, transparent:true, toneMapped:false}),0.15,2.25,-1.995);
  // lámpara de pie
  cyl(0.16,0.17,0.03,MAT.metal,1.2,0.015,-1.65); cyl(0.015,0.015,1.45,MAT.metal,1.2,0.74,-1.65);
  cyl(0.12,0.26,0.32,MAT.shade,1.2,1.62,-1.65);

  /* ---- Z4 silla de corte sobre la goma ---- */
  ZC = 4;
  var mat = box(1.7,0.012,1.9,MAT.mat,0.15,0.006,-0.55); mat.castShadow=false;
  var chair = new THREE.Group(); chair.position.set(0.15,0,-0.75); chair.rotation.y=-Math.PI/2; root.add(chair);
  box(0.55,0.04,0.55,MAT.metal,0,0.025,0,chair);
  cyl(0.07,0.07,0.38,MAT.metal,0,0.24,0,chair);
  box(0.6,0.06,0.6,MAT.metal,0,0.41,0,chair);
  box(0.56,0.14,0.56,MAT.leather,0,0.5,0,chair);
  var back = box(0.12,0.72,0.56,MAT.leather,0.27,0.92,0,chair); back.rotation.z=-0.12;
  box(0.08,0.14,0.3,MAT.leather,0.36,1.38,0,chair);
  box(0.5,0.06,0.08,MAT.leather,-0.02,0.76,0.3,chair); box(0.5,0.06,0.08,MAT.leather,-0.02,0.76,-0.3,chair);
  box(0.04,0.18,0.04,MAT.metal,-0.2,0.66,0.3,chair); box(0.04,0.18,0.04,MAT.metal,-0.2,0.66,-0.3,chair);
  box(0.12,0.04,0.4,MAT.metal,-0.48,0.2,0,chair); box(0.3,0.03,0.04,MAT.metal,-0.34,0.3,0,chair);
  // lámpara hexagonal de tubos
  var hex = new THREE.Group(); hex.position.set(0.15,2.28,-0.65); root.add(hex);
  for (var si=0; si<6; si++){
    var phi = si*Math.PI/3, rin = 0.55*Math.cos(Math.PI/6);
    var tb = new THREE.Mesh(new THREE.BoxGeometry(0.52,0.035,0.035), MAT.led);
    tb.position.set(rin*Math.cos(phi),0,rin*Math.sin(phi)); tb.rotation.y = -phi-Math.PI/2; hex.add(tb);
    var fr = new THREE.Mesh(new THREE.BoxGeometry(0.56,0.03,0.05), MAT.frame);
    fr.position.set(rin*Math.cos(phi),0.04,rin*Math.sin(phi)); fr.rotation.y = -phi-Math.PI/2; hex.add(fr);
  }
  [0,2,4].forEach(function(k){ var a=k*Math.PI/3; cyl(0.004,0.004,0.36,MAT.frame,0.15+0.5*Math.cos(a),2.46,-0.65+0.5*Math.sin(a)); });

  /* ---- Z7 estante de la entrada ---- */
  ZC = 7;
  box(0.03,0.85,0.34,MAT.wood,0.865,0.425,1.79); box(0.03,0.85,0.34,MAT.wood,1.435,0.425,1.79);
  [0.03,0.42,0.84].forEach(function(y){ box(0.6,0.025,0.34,MAT.wood,1.15,y,1.79); });
  box(0.6,0.85,0.02,MAT.wood,1.15,0.425,1.95);
  cyl(0.07,0.08,0.42,MAT.red,0.98,1.06,1.78); cyl(0.025,0.03,0.08,MAT.red,0.98,1.31,1.78);
  cyl(0.05,0.055,0.3,MAT.amber,1.18,1.0,1.8); cyl(0.045,0.05,0.26,MAT.amber,1.33,0.98,1.76);
  [0.95,1.07,1.19,1.31].forEach(function(x,i){ cyl(0.03,0.03,0.14,[MAT.prodA,MAT.accent,MAT.prodB,MAT.green][i],x,0.505,1.78); });

  /* ---- Z1 entrada: pizarra con QR ---- */
  ZC = 1;
  var aframe = new THREE.Group(); aframe.position.set(0.55,0,2.62); root.add(aframe);
  var fb = new THREE.Group(); fb.position.set(0,0.38,0.09); fb.rotation.x=-0.22; aframe.add(fb);
  box(0.5,0.76,0.025,MAT.frame,0,0,0,fb);
  plane(0.36,0.48,new THREE.MeshBasicMaterial({map:qrTex, toneMapped:false}),0,0.04,0.014,0,0,fb);
  var bb = box(0.5,0.76,0.025,MAT.frame,0,0.38,-0.09,aframe); bb.rotation.x=0.22;
  ZC = null;

  /* ---- personas ---- */
  function person(torsoMat, apron){
    var g = new THREE.Group();
    var legs = tag(new THREE.Mesh(new THREE.BoxGeometry(0.3,0.55,0.2), MAT.pants)); legs.position.y=0.275; g.add(legs);
    var torso = tag(new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.2,0.62,16), torsoMat)); torso.position.y=0.86; g.add(torso);
    var head = tag(new THREE.Mesh(new THREE.SphereGeometry(0.13,16,12), MAT.skin)); head.position.y=1.32; g.add(head);
    if (apron){ var a = tag(new THREE.Mesh(new THREE.BoxGeometry(0.3,0.55,0.03), MAT.accent)); a.position.set(0,0.8,0.2); g.add(a); }
    g.userData.legs = legs; root.add(g); return g;
  }
  function sit(p,on){ var L=p.userData.legs; if(on){ L.rotation.x=-Math.PI/2; L.position.set(0,0.5,0.2); } else { L.rotation.x=0; L.position.set(0,0.275,0); } }
  var barber = person(MAT.barber, true);
  barber.position.set(0.85,0,-0.45);
  var barberRot = Math.atan2(0.15-0.85, -0.75+0.45);
  barber.rotation.y = barberRot;
  var customer = person(MAT.cliente, false);

  /* ---- texturas por tema ---- */
  var floorTex = null, brickL = null, brickB = null;
  function floorCanvas(t){
    return canvasTex(1024,1024,function(g,w,h){
      var r = mulberry32(3), x, y;
      if (t.pattern==='tiles'){
        var tn=12, ts=w/tn, tx, ty, k;
        for (ty=0;ty<tn;ty++) for (tx=0;tx<tn;tx++){
          g.fillStyle = mix(t.floorA,'#ffffff',r()*0.25); g.fillRect(tx*ts,ty*ts,ts,ts);
          g.strokeStyle = t.floorB; g.globalAlpha = 0.55; g.lineWidth = 2;
          for (k=0;k<7;k++){
            var px0 = tx*ts + r()*ts, py0 = ty*ts + r()*ts;
            g.beginPath(); g.moveTo(px0,py0);
            for (var q=0;q<3;q++){ px0 = Math.min(tx*ts+ts, Math.max(tx*ts, px0 + (r()-0.5)*40)); py0 = Math.min(ty*ts+ts, Math.max(ty*ts, py0 + (r()-0.5)*40)); g.lineTo(px0,py0); }
            g.stroke();
          }
          g.globalAlpha = 1;
        }
        g.strokeStyle='rgba(0,0,0,0.28)'; g.lineWidth=3;
        for (k=0;k<=tn;k++){ g.beginPath(); g.moveTo(k*ts,0); g.lineTo(k*ts,h); g.stroke(); g.beginPath(); g.moveTo(0,k*ts); g.lineTo(w,k*ts); g.stroke(); }
      } else if (t.pattern==='checker'){
        var n=8, s=w/n;
        for(y=0;y<n;y++) for(x=0;x<n;x++){ g.fillStyle=((x+y)%2)?t.floorB:t.floorA; g.fillRect(x*s,y*s,s,s); }
        g.strokeStyle='rgba(0,0,0,0.18)'; g.lineWidth=2;
        for(x=0;x<=n;x++){ g.beginPath(); g.moveTo(x*s,0); g.lineTo(x*s,h); g.stroke(); g.beginPath(); g.moveTo(0,x*s); g.lineTo(w,x*s); g.stroke(); }
      } else if (t.pattern==='concrete'){
        g.fillStyle=t.floorA; g.fillRect(0,0,w,h);
        for(var i=0;i<60;i++){ var gx=r()*w, gy=r()*h, gr=40+r()*140, gr2=g.createRadialGradient(gx,gy,0,gx,gy,gr); gr2.addColorStop(0,'rgba(0,0,0,'+(0.04+r()*0.06)+')'); gr2.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr2; g.fillRect(gx-gr,gy-gr,gr*2,gr*2); }
        for(i=0;i<5000;i++){ g.fillStyle=r()<0.5?'rgba(255,255,255,0.05)':'rgba(0,0,0,0.07)'; g.fillRect(r()*w,r()*h,2,2); }
        g.strokeStyle='rgba(0,0,0,0.25)'; g.lineWidth=2;
        [0,512].forEach(function(p){ g.beginPath(); g.moveTo(p,0); g.lineTo(p,h); g.stroke(); g.beginPath(); g.moveTo(0,p); g.lineTo(w,p); g.stroke(); });
      } else {
        var rows=22, rh=h/rows;
        for(y=0;y<rows;y++){
          x = -r()*300;
          while(x<w){
            var len = 220+r()*260;
            g.fillStyle = mix(t.floorA, t.floorB, r()); g.fillRect(x, y*rh, len, rh-2);
            g.fillStyle='rgba(0,0,0,0.06)'; for(var k=0;k<3;k++) g.fillRect(x, y*rh+4+r()*(rh-10), len, 1);
            g.fillStyle='rgba(0,0,0,0.35)'; g.fillRect(x+len, y*rh, 2, rh);
            x += len+2;
          }
          g.fillStyle='rgba(0,0,0,0.35)'; g.fillRect(0, y*rh+rh-2, w, 2);
        }
      }
    });
  }
  function brickCanvas(t){
    return canvasTex(512,256,function(g,w,h){
      g.fillStyle=mix(t.wall,'#d8d2c8',0.55); g.fillRect(0,0,w,h);
      var r = mulberry32(5), bh=32, bw=102;
      for(var y=0;y<h/bh;y++){
        var off = (y%2) ? -bw/2 : 0;
        for(var x=off;x<w;x+=bw){ g.fillStyle=mix(t.wall,'#3b1d14',r()*0.35); g.fillRect(x+2,y*bh+2,bw-4,bh-4); }
      }
    });
  }
  function applyTheme(){
    var t = TEMA;
    THEME = t;
    ROLES.forEach(function(k){ MAT[k].color.set(t[k]); });
    if (floorTex) floorTex.dispose();
    floorTex = floorCanvas(t); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(0.75,1);
    MAT.floor.map = floorTex; MAT.floor.needsUpdate = true;
    if (brickL){ brickL.dispose(); brickB.dispose(); brickL = brickB = null; }
    if (t.wallPattern==='brick'){
      brickL = brickCanvas(t); brickL.wrapS = brickL.wrapT = THREE.RepeatWrapping; brickL.repeat.set(4.24/1.2, 2.6/0.6);
      brickB = brickL.clone(); brickB.needsUpdate = true; brickB.repeat.set(3.24/1.2, 2.6/0.6);
      MAT.wallL.map = brickL; MAT.wallB.map = brickB; MAT.wallL.color.set('#ffffff'); MAT.wallB.color.set('#ffffff');
    } else {
      MAT.wallL.map = null; MAT.wallB.map = null; MAT.wallL.color.set(t.wall); MAT.wallB.color.set(t.wall);
    }
    MAT.wallL.needsUpdate = MAT.wallB.needsUpdate = true;
    redraw(signTex);
  }
  applyTheme();
  roof.visible = false;
  sit(customer, true); customer.position.set(0.15,0.07,-0.75); customer.rotation.y = Math.PI;

  /* ---- camara: gira sola y despacito, y se puede arrastrar de costado ---- */
  var giro = 0.5, base = 0.5, tomado = null, visible = true, pedido = 0, t0 = performance.now();
  function dibujar(ahora){
    pedido = 0;
    if (!quieto && !tomado) giro = base + Math.sin((ahora-t0)/6000)*0.32;
    var W = stage.clientWidth||1, H = stage.clientHeight||1, a = W/H;
    var R = 9.4*Math.max(1, 1.15/a), phi = 0.86;
    camera.position.set(R*Math.sin(phi)*Math.sin(giro), 1.0+R*Math.cos(phi), 0.2+R*Math.sin(phi)*Math.cos(giro));
    camera.lookAt(0,1.0,0.2);
    if (!quieto) barber.rotation.y = barberRot + Math.sin(ahora/770)*0.15;
    renderer.render(scene, camera);
    if (visible && !quieto) pedir();
  }
  function pedir(){ if (!pedido) pedido = requestAnimationFrame(dibujar); }
  function medir(){
    var W = stage.clientWidth||1, H = stage.clientHeight||1;
    renderer.setSize(W,H,false); camera.aspect = W/H; camera.updateProjectionMatrix(); pedir();
  }
  canvas.addEventListener('pointerdown', function(e){ tomado = {x:e.clientX, g:giro}; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', function(e){ if (tomado){ giro = tomado.g-(e.clientX-tomado.x)*0.008; pedir(); } });
  function soltar(){ if (tomado){ tomado = null; base = giro; t0 = performance.now(); pedir(); } }
  canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
  new ResizeObserver(medir).observe(stage);
  // Fuera de pantalla no se dibuja: cuida la bateria del celular.
  new IntersectionObserver(function(x){ visible = x[0].isIntersecting; if (visible) pedir(); }).observe(stage);
  if (document.fonts) document.fonts.ready.then(function(){ redraw(signTex); redraw(qrTex); pedir(); });
  medir();
}
