const assert = require('node:assert/strict');
require('./helpers/mock-canvas.cjs')();
const c = require('../dist/index.js');
require('../dist/tweenjs.js');
function stage() {
  const s = new c.Stage(c.createCanvas(200, 200));
  s.tickOnUpdate = false;
  return s;
}
function assertRedraw(s, mutate) {
  s.update();
  const before = s.canvas.clears.length;
  mutate(); s.update();
  assert.ok(s.canvas.clears.length > before, 'visual changes must invalidate and redraw');
}

const regions = new c.DirtyRegionManager();
regions.reset(200, 200);
regions.addRect({x:5,y:5,width:12,height:12});
regions.addRect({x:10,y:10,width:20,height:20});
assert.deepEqual(regions.regions, [{x:3,y:3,width:29,height:29}]);
// A merge can expand into a previously visited region.
regions.reset(200,200);
regions.addRect({x:2,y:2,width:1,height:1});
regions.addRect({x:20,y:2,width:1,height:1});
regions.addRect({x:10,y:2,width:9,height:1});
assert.ok(regions.regions.some(r => r.x+r.width >= 23));

const image = {width:10,height:10};
const clearStage = stage(); clearStage.addChild(new c.Bitmap(image));
assertRedraw(clearStage, () => clearStage.clear());
assertRedraw(clearStage, () => { clearStage.canvas.width = 300; });
assertRedraw(clearStage, () => clearStage.invalidate());

const matrixStage = stage(), matrixBitmap = new c.Bitmap(image);
matrixBitmap.transformMatrix = new c.Matrix2D(); matrixStage.addChild(matrixBitmap);
assertRedraw(matrixStage, () => matrixBitmap.transformMatrix.setValues(-1,0,0,1,10,0));
const sheet = (img) => new c.SpriteSheet({images:[img],frames:[[0,0,10,10]]});
const spriteStage = stage(), sprite = new c.Sprite(sheet(image));
sprite.gotoAndStop(0); spriteStage.addChild(sprite);
assertRedraw(spriteStage, () => { sprite.spriteSheet = sheet({...image}); });
const manual = stage(), bitmap = new c.Bitmap(image);
bitmap.cache(0,0,10,10,2);
assert.equal(bitmap.getBounds().width, 10);
manual.addChild(bitmap);
assertRedraw(manual, () => bitmap.updateCache());
const external = stage(), source = c.createCanvas(10,10), dynamic = new c.Bitmap(source);
external.addChild(dynamic);
assertRedraw(external, () => { source.getContext('2d').drawImage(image,0,0); dynamic.invalidate(); });

const cached = stage(), group = new c.Container();
group.addChild(new c.Bitmap(image)); cached.addChild(group);
cached._cacheManager.staticFrames = 2;
for (let i=0;i<3;i++) cached.update();
const cache = group.bitmapCache;
assert.ok(group._autoCache);
assertRedraw(cached, () => {group.x=30;});
assert.strictEqual(group.bitmapCache,cache);
assertRedraw(cached, () => {group.alpha=0.5;});
assert.equal(group._autoCache,false);
for (let i=0;i<3;i++) cached.update();
assert.equal(group._autoCache,false);
group.alpha=1;
for (let i=0;i<3;i++) cached.update();
assert.ok(group._autoCache);
assertRedraw(cached, () => {group.children[0].x=20;});
assert.equal(group._autoCache,false);
for (let i=0;i<3;i++) cached.update();
const oldScale = group.bitmapCache.scale;
assertRedraw(cached, () => {cached.scaleX=cached.scaleY=oldScale*2;});
assert.ok(!group._autoCache || group.bitmapCache.scale >= oldScale*2);

// Removing unbounded effects or a restricted Stage render mode must repaint.
const transitions = stage(), effectBitmap = new c.Bitmap(image);
transitions.addChild(effectBitmap);
transitions.update();
for (const [target,key,value] of [
  [effectBitmap,'shadow',new c.Shadow('#000',20,20,10)],
  [transitions,'shadow',new c.Shadow('#000',20,20,10)],
  [effectBitmap,'compositeOperation','destination-out'],
  [transitions,'compositeOperation','destination-out'],
  [effectBitmap,'mask',new c.Shape()],
  [transitions,'mask',new c.Shape()],
  [transitions,'drawRect',new c.Rectangle(0,0,5,5)],
  [transitions,'autoClear',false],
]) {
  const old=target[key];
  target[key]=value; transitions.update();
  target[key]=old; transitions.update();
  assert.equal(transitions._dirtyRegionManager.fullRender,true,key+' removal');
  transitions.update();
  assert.equal(transitions._dirtyRegionManager.fullRender,false,key+' stable');
}
transitions.dispose();

const inherited = stage(), parent = new c.Container(), inner = new c.Container();
inner.addChild(new c.Bitmap(image),new c.Bitmap(image).set({x:5}));
parent.addChild(inner); inherited.addChild(parent);
inherited._cacheManager.staticFrames=1;
for (let i=0;i<3;i++) inherited.update();
assert.ok(parent._autoCache || inner._autoCache);
parent.alpha=0.5;
for (let i=0;i<3;i++) inherited.update();
assert.ok(!parent._autoCache && !inner._autoCache);
parent.alpha=1;
for (let i=0;i<3;i++) inherited.update();
assert.ok(parent._autoCache || inner._autoCache);
inherited.alpha=0.5;
for (let i=0;i<3;i++) inherited.update();
assert.ok(!parent._autoCache && !inner._autoCache);
inherited.dispose();

// A failed optional cache allocation must not break drawing or consume budget.
const allocation = stage(), allocationGroup = new c.Container();
allocationGroup.addChild(new c.Bitmap(image));
allocation.addChild(allocationGroup);
allocation._cacheManager.staticFrames=1;
allocation.update();
const originalCreate=c.createCanvas;
try {
  c.createCanvas=()=>{throw new Error('simulated allocation failure');};
  assert.doesNotThrow(()=>allocation.update());
  assert.equal(allocationGroup._autoCache,false);
  assert.equal(allocationGroup.bitmapCache,undefined);
  assert.equal(allocation._cacheManager.totalCachePixels,0);
} finally { c.createCanvas=originalCreate; allocation.dispose(); }

const unsafe = stage(), unsafeGroup = new c.Container(), unknown = new c.Shape();
unknown.graphics.append({exec(ctx) {ctx.drawImage(image,80,0);}});
unsafeGroup.addChild(new c.Bitmap(image),unknown); unsafe.addChild(unsafeGroup);
unsafe._cacheManager.staticFrames=1;
for (let i=0;i<4;i++) unsafe.update();
assert.equal(unsafeGroup._autoCache,false);
const shadowed = new c.Container(), shadowChild = new c.Bitmap(image);
shadowChild.shadow = new c.Shadow('#000',20,20,10);
shadowed.addChild(shadowChild); shadowed._staticFrames=60;
assert.equal(new c.CacheManager()._eligible(shadowed),false);

const budget = stage(); budget.cacheBudgetPixels=800;
budget._cacheManager.staticFrames=1;
for (let i=0;i<3;i++) {const t=new c.Text('X');t.setBounds(0,0,10,10);budget.addChild(t);}
for (let i=0;i<4;i++) budget.update();
assert.ok(budget._cacheManager.totalCachePixels <= 800);
assert.equal(budget.children.filter(o => o._autoCache).length,2);
budget.cacheBudgetPixels=0;
assert.equal(budget._cacheManager.totalCachePixels,0);
assert.ok(budget.children.every(o => !o._autoCache));
assert.throws(() => {budget.cacheBudgetPixels=-1;},RangeError);

const touch = stage(), button = new c.Bitmap(image);
touch.addChild(button); touch._getObjectsUnderPoint = x => x<10 ? button : null;
let clicks=0, ups=0; button.on('click',()=>clicks++); button.on('pressup',()=>ups++);
c.Touch.enable(touch);
const event = (type,x=2) => ({type,changedTouches:[{identifier:1,x,y:2}]});
c.Touch.handleEvent(touch,event('touchstart')); c.Touch.handleEvent(touch,event('touchcancel'));
assert.equal(clicks,0); assert.equal(ups,1);
c.Touch.handleEvent(touch,event('touchstart')); c.Touch.handleEvent(touch,event('touchend',50));
assert.equal(clicks,0);
c.Touch.handleEvent(touch,event('touchstart')); c.Touch.handleEvent(touch,event('touchend'));
assert.equal(clicks,1);
c.Touch.handleEvent(touch,event('touchstart')); c.Touch.disable(touch);
assert.deepEqual(touch._pointerData,{}); assert.equal(touch._primaryPointerID,null);
assert.equal(clicks,1);

let applicationLoads=0;
const pending={width:0,height:0,onload() {applicationLoads++;}};
const originalLoad=pending.onload;
const asyncA=new c.SpriteSheet({images:[pending],frames:{width:10,height:10}});
const asyncB=new c.SpriteSheet({images:[pending],frames:[[0,0,10,10]]});
assert.equal(asyncA.complete,false); assert.equal(asyncB.complete,false);
pending.width=20; pending.height=10; pending.onload();
assert.equal(applicationLoads,1); assert.strictEqual(pending.onload,originalLoad);
assert.equal(asyncA.complete,true); assert.equal(asyncA.getNumFrames(),2);
assert.equal(asyncA._frameCache.length,2); assert.equal(asyncB.complete,true);
const failing={width:0,height:0};
const failed=new c.SpriteSheet({images:[failing],frames:{width:10,height:10}});
let errors=0; failed.on('error',()=>errors++); failing.onerror();
assert.equal(errors,1); assert.equal(failed.complete,false);
assert.throws(() => new c.SpriteSheet({images:[image],frames:{width:0,height:10}}));
assert.throws(() => new c.SpriteSheet({images:['url.png'],frames:[[0,0,10,10]]}));

const ticker=c.Ticker, queue=[]; let cancellations=0;
ticker.requestAnimationFrame = fn => {queue.push(fn);return queue.length;};
ticker.cancelAnimationFrame = () => cancellations++;
ticker.timingMode=ticker.RAF; ticker.addEventListener('tick',()=>{});
const stale=queue[0]; ticker.reset(); assert.equal(cancellations,1);
assert.doesNotThrow(stale); assert.equal(queue.length,1);
ticker.addEventListener('tick',()=>ticker.reset());
stale(); assert.equal(queue.length,2);
assert.doesNotThrow(queue[1]);
ticker.requestAnimationFrame=ticker.cancelAnimationFrame=null;
ticker.timingMode=ticker.TIMEOUT; ticker.reset();

cached.dispose(); assert.equal(cached.canvas,null);
assert.equal(cached._cacheManager.totalCachePixels,0);
assert.equal(cached._stageRenderList.length,0);
assert.doesNotThrow(()=>cached.dispose());

// Culling reaches nested containers, rather than redrawing every sibling.
const nested=stage(), nestedGroup=new c.Container();
const near=new c.Bitmap(image), far=new c.Bitmap(image).set({x:150,y:150});
nestedGroup.addChild(near,far); nested.addChild(nestedGroup); nested.update();
const beforeNested=nested.canvas.draws.length;
near.x=5; nested.update();
assert.equal(nested.canvas.draws.length-beforeNested,1);

// Reparenting must not let the old Stage release the new Stage's cache.
const oldStage=stage(), newStage=stage(), reparented=new c.Container();
reparented.addChild(new c.Bitmap(image)); oldStage.addChild(reparented);
oldStage._cacheManager.staticFrames=newStage._cacheManager.staticFrames=1;
oldStage.update(); oldStage.update();
assert.ok(reparented._autoCache);
newStage.addChild(reparented); newStage.update(); newStage.update();
const newCache=reparented.bitmapCache;
oldStage.update();
assert.strictEqual(reparented.bitmapCache,newCache);
oldStage.dispose(); newStage.dispose();



// Removing a nested effect object also requires clearing pixels outside its bounds.
const removedEffect = stage(), effectGroup = new c.Container();
const shadowBitmap = new c.Bitmap(image);
shadowBitmap.shadow = new c.Shadow('#000',40,0,8);
effectGroup.addChild(shadowBitmap,new c.Bitmap(image).set({x:20}));
removedEffect.addChild(effectGroup);
removedEffect.update();
effectGroup.removeChild(shadowBitmap);
removedEffect.update();
assert.equal(removedEffect._dirtyRegionManager.fullRender,true);
removedEffect.update();
assert.equal(removedEffect._dirtyRegionManager.fullRender,false);
removedEffect.dispose();

// Retained state is owned by its Stage, not shared when objects are reparented.
const stateA=stage(), stateB=stage(), transferred=new c.Bitmap(image);
stateA.addChild(transferred); stateA.update(); stateA.update();
const stateBefore=stateA._phase2States[transferred.id];
stateB.addChild(transferred); transferred.x=25; stateB.update(); stateB.update();
assert.notStrictEqual(stateA._phase2States[transferred.id],stateB._phase2States[transferred.id]);
assert.equal(stateBefore.xProp,0);
stateA.update();
assert.equal(stateA._phase2States[transferred.id],undefined);
transferred.x=30; stateB.update(); stateB.update();
assert.equal(stateB._phase2States[transferred.id].xProp,30);
stateA.dispose(); stateB.dispose();

// A materialized graphics path should be scanned exactly once per object.
const graphicsStage=stage(), scanned=new c.Shape();
scanned.setBounds(0,0,20,20);
scanned.graphics.beginFill('#123').drawRect(0,0,10,10);
const command=scanned.graphics.command;
let reads=0, x=command.x;
Object.defineProperty(command,'x',{enumerable:true,configurable:true,get(){reads++;return x;},set(value){x=value;}});
graphicsStage.addChild(scanned);
graphicsStage.update(); graphicsStage.update();
reads=0;
scanned._getPhase2ContentVersion();
assert.equal(reads,1);
assertRedraw(graphicsStage,()=>{command.x=5;});
assertRedraw(graphicsStage,()=>{scanned.graphics=new c.Graphics().beginFill('#123').drawRect(5,0,10,10);});
scanned.graphics.trackCommandChanges=false;
assertRedraw(graphicsStage,()=>{scanned.graphics.store();});
assertRedraw(graphicsStage,()=>{scanned.graphics.unstore();});
graphicsStage.dispose();

// Removing a Container's own tick listener must not stop descendant animation.
const tickStage=stage(), tickGroup=new c.Container(), tickChild=new c.Bitmap(image);
tickStage.tickOnUpdate=true;
let childTicks=0;
const ownTick=()=>{};
tickGroup.on('tick',ownTick);
tickChild.on('tick',()=>childTicks++);
tickGroup.addChild(tickChild); tickStage.addChild(tickGroup);
tickStage.update();
tickGroup.removeAllEventListeners('tick');
tickStage.update();
assert.equal(childTicks,2);
tickStage.dispose();

// Ineligible Bitmap leaves bypass event/ancestor cache eligibility checks.
const eligibility=new c.CacheManager(), leaf=new c.Bitmap(image);
leaf._staticFrames=100;
let eventChecks=0;
leaf._hasMouseEventListener=()=>{eventChecks++;return false;};
assert.equal(eligibility._eligible(leaf),false);
assert.equal(eventChecks,0);



// Automatic bounds keep ordinary vector scenes on the dirty-render path.
const autoStage=stage(), autoGroup=new c.Container(), autoShape=new c.Shape(), farShape=new c.Shape();
autoStage.cacheBudgetPixels=0;
autoShape.graphics.beginFill('#123').drawRect(5,6,20,10);
farShape.graphics.beginFill('#456').drawCircle(140,140,8);
autoGroup.addChild(autoShape,farShape); autoStage.addChild(autoGroup);
const boundsOf=o=>{const r=o.getBounds();return r && [r.x,r.y,r.width,r.height];};
assert.deepEqual(boundsOf(autoShape),[5,6,20,10]);
assert.deepEqual(boundsOf(farShape),[132,132,16,16]);
autoStage.update(); autoStage.update();
assert.equal(autoStage._dirtyRegionManager.fullRender,false);
autoShape.x=10; autoStage.update();
assert.equal(autoStage._dirtyRegionManager.fullRender,false);
assert.ok(autoStage._dirtyRegionManager.regions.length>0);
autoShape.graphics.command.w=30;
assert.deepEqual(boundsOf(autoShape),[5,6,30,10]);
autoStage.update();
assert.ok(autoStage._dirtyRegionManager.regions.length>0);
autoShape.setBounds(0,0,50,50);
assert.deepEqual(boundsOf(autoShape),[0,0,50,50]);
autoShape.setBounds(null);
assert.deepEqual(boundsOf(autoShape),[5,6,30,10]);
autoStage.dispose();

const geometry=new c.Shape();
const g=geometry.graphics;
g.beginFill('#123').moveTo(0,0).quadraticCurveTo(20,-15,30,0).bezierCurveTo(40,25,50,-20,60,0);
assert.deepEqual(boundsOf(geometry),[0,-20,60,45]);
g.clear().beginFill('#123').drawEllipse(5,6,30,20);
assert.deepEqual(boundsOf(geometry),[5,6,30,20]);
g.clear().beginFill('#123').drawRoundRect(5,6,30,20,5);
assert.deepEqual(boundsOf(geometry),[5,6,30,20]);
g.clear().beginFill('#123').arc(10,20,6,0,Math.PI);
assert.deepEqual(boundsOf(geometry),[4,14,12,12]);
g.clear().beginFill('#123').drawPolyStar(10,20,6,5,0.5);
assert.deepEqual(boundsOf(geometry),[4,14,12,12]);
g.clear().setStrokeStyle(4,'round','round',2).beginStroke('#123').moveTo(0,0).lineTo(20,0);
const stroke=boundsOf(geometry);
assert.ok(stroke[0]<=-2 && stroke[1]<=-2 && stroke[0]+stroke[2]>=22 && stroke[1]+stroke[3]>=2);
g.clear().beginStroke('#123').moveTo(0,0).lineTo(20,0);
assert.equal(geometry.getBounds(),null);
g.clear().setStrokeStyle(4,'round','round',2,true).beginStroke('#123').moveTo(0,0).lineTo(20,0);
assert.equal(geometry.getBounds(),null);
g.clear().beginFill('#123').moveTo(0,0).arcTo(10,10,20,0,5);
assert.equal(geometry.getBounds(),null);
g.clear().append({exec(ctx){ctx.rect(0,0,100,100);}});
assert.equal(geometry.getBounds(),null);
g.clear().beginFill('#123').drawRect(0,0,20,20);
g.store(); assert.equal(geometry.getBounds(),null);
g.unstore(); assert.deepEqual(boundsOf(geometry),[0,0,20,20]);
g.store(); g.clear().beginFill('#123').drawRect(1,2,3,4);
assert.deepEqual(boundsOf(geometry),[1,2,3,4]);
g.trackCommandChanges=false;
assert.deepEqual(boundsOf(geometry),[1,2,3,4]); // Warm the API-only bounds snapshot.
g.command.w=9; assert.deepEqual(boundsOf(geometry),[1,2,3,4]);
geometry.invalidate(); assert.deepEqual(boundsOf(geometry),[1,2,9,4]);

// One shared Graphics geometry analysis per prepare pass, even in deep groups.
const sharedStage=stage(), sharedGroup=new c.Container(), sharedInner=new c.Container();
sharedStage.cacheBudgetPixels=0;
const sharedGraphics=new c.Graphics().beginFill('#123').drawRect(0,0,10,10);
let geometryScans=0;
const calculate=sharedGraphics._calculateAutoBounds;
sharedGraphics._calculateAutoBounds=function(){geometryScans++;return calculate.call(this);};
sharedInner.addChild(new c.Shape(sharedGraphics),new c.Shape(sharedGraphics).set({x:20}));
sharedGroup.addChild(sharedInner); sharedStage.addChild(sharedGroup);
sharedStage.update(); sharedStage.update();
assert.equal(geometryScans,2);
sharedGraphics.trackCommandChanges=false; geometryScans=0;
sharedStage.update(); sharedStage.update(); sharedStage.update();
assert.equal(geometryScans,1);
sharedStage.dispose();



// Deep groups measure each leaf once; unchanged world matrices do not multiply.
const deepStage=stage(), deepRoot=new c.Container();
deepStage.cacheBudgetPixels=0;
let deepParent=deepRoot;
for (let i=0;i<20;i++) {
  const group=new c.Container(); group.x=1;
  deepParent.addChild(group); deepParent=group;
}
for (let i=0;i<100;i++) deepParent.addChild(new c.Bitmap({width:8,height:8}).set({x:(i%10)*12,y:Math.floor(i/10)*12}));
deepStage.addChild(deepRoot);
let boundsReads=0, matrixPrependCalls=0;
const originalBitmapBounds=c.Bitmap.prototype.getBounds;
const originalPrependMatrix=c.Matrix2D.prototype.prependMatrix;
c.Bitmap.prototype.getBounds=function(){boundsReads++;return originalBitmapBounds.call(this);};
c.Matrix2D.prototype.prependMatrix=function(matrix){matrixPrependCalls++;return originalPrependMatrix.call(this,matrix);};
try {
  deepStage.update();
  boundsReads=matrixPrependCalls=0;
  deepStage.update();
  assert.equal(boundsReads,100);
  assert.equal(matrixPrependCalls,0);
  const firstLeaf=deepParent.children[0];
  assert.equal(firstLeaf._phase2Matrix.tx,20);
  deepRoot.x=5; boundsReads=matrixPrependCalls=0; deepStage.update();
  assert.equal(boundsReads,100);
  assert.equal(matrixPrependCalls,121);
  assert.equal(firstLeaf._phase2Matrix.tx,25);
  firstLeaf.transformMatrix=new c.Matrix2D(1,0,0,1,7,3);
  deepStage.update(); assert.equal(firstLeaf._phase2Matrix.tx,32);
  firstLeaf.transformMatrix.tx=11;
  deepStage.update(); assert.equal(firstLeaf._phase2Matrix.tx,36);
} finally {
  c.Bitmap.prototype.getBounds=originalBitmapBounds;
  c.Matrix2D.prototype.prependMatrix=originalPrependMatrix;
  deepStage.dispose();
}

// Empty, hidden and restored groups must invalidate their previous pixels.
const visibilityStage=stage(), visibilityGroup=new c.Container(), visibilityLeaf=new c.Bitmap(image);
visibilityStage.cacheBudgetPixels=0;
visibilityGroup.addChild(visibilityLeaf); visibilityStage.addChild(visibilityGroup);
visibilityStage.update(); visibilityStage.update();
visibilityLeaf.visible=false; visibilityStage.update();
assert.equal(visibilityStage._dirtyRegionManager.fullRender,false);
assert.ok(visibilityStage._dirtyRegionManager.regions.length>0);
visibilityStage.update(); assert.equal(visibilityStage._dirtyRegionManager.regions.length,0);
for (const mutate of [()=>{visibilityLeaf.visible=true;},()=>{visibilityGroup.visible=false;},
  ()=>{visibilityGroup.visible=true;},()=>{visibilityGroup.alpha=0;},()=>{visibilityGroup.alpha=1;}]) {
  mutate(); visibilityStage.update(); assert.ok(visibilityStage._dirtyRegionManager.regions.length>0);
}
visibilityStage.dispose();

const explicitStage=stage(), explicitGroup=new c.Container();
explicitStage.cacheBudgetPixels=0;
explicitGroup.setBounds(-10,-10,50,50); explicitGroup.addChild(new c.Bitmap(image));
explicitStage.addChild(explicitGroup); explicitStage.update();
assert.equal(explicitStage._phase2States[explicitGroup.id].aggregate,false);
assert.deepEqual(boundsOf(explicitGroup),[-10,-10,50,50]);
explicitGroup.setBounds(null); explicitStage.update();
assert.equal(explicitStage._phase2States[explicitGroup.id].aggregate,true);
explicitGroup.getBounds=function(){return new c.Rectangle(0,0,60,60);};
explicitStage.update(); assert.equal(explicitStage._phase2States[explicitGroup.id].aggregate,false);
explicitStage.dispose();

// Automatic cache allocation is bounded and stable parents take priority.
const allocationStage=stage(), allocationRoot=new c.Container();
allocationStage._cacheManager.staticFrames=1;
for (let i=0;i<8;i++) {
  const shape=new c.Shape(); shape.graphics.beginFill('#123').drawRect(i*12,0,8,8);
  allocationRoot.addChild(shape);
}
allocationStage.addChild(allocationRoot);
allocationStage.update();
const createSurface=c.createCanvas;
let createdSurfaces=0;
try {
  c.createCanvas=(...args)=>{createdSurfaces++;return createSurface(...args);};
  allocationStage.update();
  assert.equal(createdSurfaces,1);
  assert.ok(allocationRoot._autoCache);
  assert.ok(allocationRoot.children.every(o=>!o._autoCache));
} finally {c.createCanvas=createSurface;allocationStage.dispose();}

const cappedStage=stage(); cappedStage._cacheManager.staticFrames=1;
for (let i=0;i<12;i++) {
  const shape=new c.Shape(); shape.graphics.beginFill('#123').drawRect(0,0,6,6);
  shape.x=i*10; cappedStage.addChild(shape);
}
cappedStage.update();
try {
  c.createCanvas=(...args)=>{createdSurfaces++;return createSurface(...args);};
  const counts=[];
  for (let i=0;i<3;i++) {createdSurfaces=0;cappedStage.update();counts.push(createdSurfaces);}
  assert.deepEqual(counts,[4,4,4]);
  assert.equal(cappedStage._cacheManager.cacheObjectCount,12);
} finally {c.createCanvas=createSurface;cappedStage.dispose();}

const ownerStage=stage(), ownedShape=new c.Shape();
ownerStage._cacheManager.staticFrames=1;
ownedShape.graphics.beginFill('#123').drawRect(0,0,20,20);
ownerStage.addChild(ownedShape);ownerStage.update();ownerStage.update();
assert.ok(ownedShape._autoCache);
ownedShape.cache(0,0,20,20);
assert.equal(ownedShape._autoCache,false);
assert.equal(ownerStage._cacheManager.totalCachePixels,0);
assert.equal(ownerStage._cacheManager.cacheObjectCount,0);
assert.ok(ownedShape.cacheCanvas);
const appCache=ownedShape.bitmapCache;
ownerStage.update();assert.strictEqual(ownedShape.bitmapCache,appCache);
ownedShape.uncache();ownerStage.update();ownerStage.update();
assert.ok(ownedShape._autoCache);
ownedShape.uncache();
assert.equal(ownerStage._cacheManager.totalCachePixels,0);
assert.equal(ownerStage._cacheManager.cacheObjectCount,0);
ownerStage.dispose();assert.equal(ownedShape._phase2GlobalBounds,null);

// Live geometry avoids expensive pixel reads for distant ordinary bitmaps.
const hitStage=stage(), hitTarget=new c.Bitmap(image);
hitStage.addChild(hitTarget);
for (let i=0;i<1000;i++) hitStage.addChild(new c.Bitmap(image).set({x:100+i*20,y:100}));
const hitContext=c.DisplayObject._getHitTestContext(), hitSurface=c.DisplayObject._hitTestCanvas;
const oldRead=hitContext.getImageData;
let hitReads=0;
try {
  hitContext.getImageData=function(){hitReads++;return oldRead.apply(this,arguments);};
  assert.strictEqual(hitStage.getObjectUnderPoint(2,2),hitTarget);
  assert.equal(hitReads,1);
  hitReads=0; assert.equal(hitStage.getObjectUnderPoint(-100,-100),null);
  assert.equal(hitReads,0);
  // Mutate after the last render; a hit must use the live transform.
  hitTarget.x=60; hitTarget.scaleX=-2; hitTarget.rotation=10;
  const point=hitTarget.localToGlobal(3,3);
  assert.strictEqual(hitStage.getObjectUnderPoint(point.x,point.y),hitTarget);
  assert.equal(hitReads,1);
  hitTarget.hitArea=new c.Bitmap(image).set({x:20});
  hitTarget.rotation=0; hitTarget.scaleX=1; hitTarget.x=0;
  assert.strictEqual(hitStage.getObjectUnderPoint(22,2),hitTarget);
  assert.equal(hitStage.getObjectUnderPoint(2,2),null);
  hitTarget.hitArea=null;
  // Custom drawing may extend beyond image bounds; it still uses pixels.
  hitTarget.draw=function(ctx){ctx.drawImage(image,80,0);return true;};
  hitReads=0;assert.strictEqual(hitStage.getObjectUnderPoint(82,2),hitTarget);
  assert.equal(hitReads,1);
  hitContext.getImageData=function(){return {data:new Uint8ClampedArray([0,0,0,1])};};
  const beforeClears=hitSurface.clears.length;
  assert.equal(hitStage.getObjectUnderPoint(82,2),null);
  assert.ok(hitSurface.clears.length>beforeClears);
  assert.equal(hitContext.globalAlpha,1);
  hitTarget.draw=function(){throw new Error('hit draw failure');};
  assert.throws(()=>hitStage.getObjectUnderPoint(82,2));
  assert.equal(hitContext.globalAlpha,1);
} finally {hitContext.getImageData=oldRead;hitStage.dispose();}

// Cancelled touches release capture without a second raster hit.
const cancelStage=stage(), cancelTarget=new c.Bitmap(image);
cancelStage.addChild(cancelTarget);
let cancelHits=0, cancelUps=0;
cancelStage._getObjectsUnderPoint=()=>{cancelHits++;return cancelTarget;};
cancelTarget.on('pressup',()=>cancelUps++);
c.Touch.enable(cancelStage);
c.Touch.handleEvent(cancelStage,{type:'touchstart',changedTouches:[{identifier:1,x:2,y:2}]});
c.Touch.handleEvent(cancelStage,{type:'touchcancel',changedTouches:[{identifier:1,x:2,y:2}]});
assert.equal(cancelHits,1);assert.equal(cancelUps,1);
cancelStage.dispose();

// Dispose from a touch callback: remaining fingers must not reach a dead canvas.
const multiStage=stage(), multiTarget=new c.Bitmap(image);
multiStage.addChild(multiTarget);
multiStage._getObjectsUnderPoint=()=>multiTarget;
let downs=0;
multiTarget.on('mousedown',()=>{downs++;multiStage.dispose();});
c.Touch.enable(multiStage);
assert.doesNotThrow(()=>c.Touch.handleEvent(multiStage,{type:'touchstart',changedTouches:[
  {identifier:1,x:2,y:2},{identifier:2,x:3,y:3}
]}));
assert.equal(downs,1);assert.equal(multiStage.canvas,null);assert.equal(multiStage.__touch,undefined);
assert.deepEqual(multiStage._pointerData,{});

// A throwing release callback must not strand other captured fingers or resources.
const throwingStage=stage(), throwingTarget=new c.Bitmap(image);
throwingStage.addChild(throwingTarget);throwingStage._getObjectsUnderPoint=()=>throwingTarget;
let releases=0;
throwingTarget.on('pressup',()=>{releases++;throw new Error('application release failed');});
c.Touch.enable(throwingStage);
c.Touch.handleEvent(throwingStage,{type:'touchstart',changedTouches:[
  {identifier:1,x:2,y:2},{identifier:2,x:3,y:3}
]});
assert.throws(()=>throwingStage.dispose());
assert.equal(releases,2);assert.equal(throwingStage.canvas,null);
assert.equal(throwingStage.__touch,undefined);assert.deepEqual(throwingStage._pointerData,{});
assert.doesNotThrow(()=>throwingStage.dispose());

const linkedA=stage(),linkedB=stage(),linkedC=stage();
linkedA.nextStage=linkedB;linkedB.nextStage=linkedC;
c.Ticker.addEventListener('tick',linkedB);
linkedB.dispose();
assert.equal(linkedA.nextStage,null);assert.equal(linkedC._prevStage,null);
assert.equal(linkedB.nextStage,null);assert.equal(linkedB._prevStage,null);
assert.ok(!c.Ticker._listeners || !c.Ticker._listeners.tick || !c.Ticker._listeners.tick.includes(linkedB));
linkedA.dispose();linkedC.dispose();c.Ticker.reset();

const tickDispose=stage();
tickDispose.tickOnUpdate=true;tickDispose.on('tick',()=>tickDispose.dispose());
assert.doesNotThrow(()=>tickDispose.update());assert.equal(tickDispose.canvas,null);
const drawDispose=stage();
drawDispose.on('drawstart',()=>drawDispose.dispose());
assert.doesNotThrow(()=>drawDispose.update());assert.equal(drawDispose.canvas,null);

// TIMEOUT fallback must reject callbacks from an earlier reset generation.
const savedTimeout=global.setTimeout,savedClearTimeout=global.clearTimeout;
const timeouts=[];
try {
  c.Ticker.reset();c.Ticker.timingMode=c.Ticker.TIMEOUT;
  global.setTimeout=fn=>{timeouts.push(fn);return timeouts.length;};
  global.clearTimeout=()=>{};
  let timeoutTicks=0;
  c.Ticker.addEventListener('tick',()=>timeoutTicks++);
  const staleTimeout=timeouts[0];
  c.Ticker.reset();c.Ticker.addEventListener('tick',()=>timeoutTicks++);
  const currentId=c.Ticker._timerId;
  staleTimeout();
  assert.equal(timeoutTicks,0);assert.equal(c.Ticker._timerId,currentId);assert.equal(timeouts.length,2);
  timeouts[1]();assert.equal(timeoutTicks,1);assert.equal(timeouts.length,3);
} finally {c.Ticker.reset();global.setTimeout=savedTimeout;global.clearTimeout=savedClearTimeout;}

// A custom context transform cannot use the translation-only Bitmap path.
const contextStage=stage(), customBitmap=new c.Bitmap(image);
contextStage._cacheManager.staticFrames=1;
let contextCalls=0;
customBitmap.updateContext=function(ctx){contextCalls++;c.DisplayObject.prototype.updateContext.call(this,ctx);ctx.translate(40,0);};
const customGroup=new c.Container();customGroup.addChild(customBitmap);contextStage.addChild(customGroup);
contextStage.update();contextStage.update();
assert.equal(contextCalls,2);assert.equal(customGroup._autoCache,false);
assert.equal(contextStage._dirtyRegionManager.fullRender,true);
customBitmap.updateContext=c.DisplayObject.prototype.updateContext;
contextStage.update();assert.equal(contextStage._dirtyRegionManager.fullRender,true);
contextStage.dispose();

// Snap-to-pixel draws need the original transform path, not unsnapped dirty bounds.
const snapStage=stage(), snapGroup=new c.Container();
snapGroup.addChild(new c.Bitmap(image));snapStage.addChild(snapGroup);
snapStage._cacheManager.staticFrames=1;snapStage.update();snapStage.update();
assert.ok(snapGroup._autoCache);
snapStage.snapToPixelEnabled=true;snapStage.update();
assert.equal(snapGroup._autoCache,false);assert.equal(snapStage._dirtyRegionManager.fullRender,true);
snapStage.snapToPixelEnabled=false;snapStage.update();assert.equal(snapStage._dirtyRegionManager.fullRender,true);
snapStage.dispose();

// Explicit bounds changes invalidate ancestor caches even if the transform is unchanged.
const changeStage=stage(),changeGroup=new c.Container(),changeChild=new c.Bitmap(image);
changeStage._cacheManager.staticFrames=1;changeGroup.addChild(changeChild);changeStage.addChild(changeGroup);
changeStage.update();changeStage.update();assert.ok(changeGroup._autoCache);
changeChild.setBounds(0,0,20,20);assert.equal(changeGroup._autoCache,false);
changeStage.update();changeStage.update();assert.ok(changeGroup._autoCache);
changeGroup.x=0.5;changeStage.update();assert.equal(changeGroup._autoCache,false);
changeGroup.x=0;changeStage.update();changeStage.update();assert.ok(changeGroup._autoCache);
changeGroup.rotation=20;changeStage.update();assert.equal(changeGroup._autoCache,false);
changeStage.dispose();

// Animate browser API calls must not attach DOM listeners or allocate timers.
const miniStage=stage();
let domCalls=0, hoverTimers=0;
miniStage.canvas.addEventListener=miniStage.canvas.removeEventListener=()=>{domCalls++;};
const previousInterval=global.setInterval;
try {
  global.setInterval=()=>{hoverTimers++;return 1;};
  miniStage.enableDOMEvents(true);miniStage.enableMouseOver(20);
  miniStage.enableMouseOver(0);miniStage.enableDOMEvents(false);
  assert.equal(domCalls,0);assert.equal(hoverTimers,0);
} finally {global.setInterval=previousInterval;miniStage.dispose();}

const glShape=new c.Shape();
glShape.graphics.beginFill('#000').drawRect(0,0,10,10);
assert.throws(()=>glShape.cache(0,0,10,10,1,{useGL:'new'}),/WebGL cache is not supported/);
glShape.uncache();glShape.cache(0,0,10,10,2);
assert.equal(glShape.bitmapCache.scale,2);
glShape.updateCache();glShape.uncache();

const alignedManager=new c.CacheManager(), alignedObject=new c.Shape();
for(const [matrix,expected] of [
  [new c.Matrix2D(1,0,0,1,0,0),1],
  [new c.Matrix2D(3,0,0,3,-2,8),3],
  [new c.Matrix2D(1,0,0,2,0,0),0],
  [new c.Matrix2D(1,0,0,1,0.5,0),0],
  [new c.Matrix2D(0,1,-1,0,0,0),0],
  [new c.Matrix2D(-1,0,0,-1,0,0),0]
]){
  alignedObject.transformMatrix=matrix;
  assert.equal(alignedManager._alignedScale(alignedObject,false),expected);
}

// The shared transform snapshot must notice every Stage transform field.
const snapshotStage=stage();
snapshotStage.cacheBudgetPixels=0;
snapshotStage.addChild(new c.Bitmap(image));
snapshotStage.update(); snapshotStage.update();
for (const [key,value] of [
  ['x',4],['y',5],['scaleX',2],['scaleY',2],['rotation',13],
  ['skewX',4],['skewY',5],['regX',1],['regY',2],
  ['alpha',0.5],['visible',false],['snapToPixel',!snapshotStage.snapToPixel],
  ['transformMatrix',new c.Matrix2D(1,0,0,1,7,8)]
]) {
  snapshotStage[key]=value;
  snapshotStage.update();
  assert.equal(snapshotStage._dirtyRegionManager.fullRender,true,key);
  snapshotStage.update();
  assert.equal(snapshotStage._dirtyRegionManager.fullRender,false,key+' stable');
}
snapshotStage.dispose();

// Ordinary and translated Bitmap paths use identical source cropping.
const cropImage={width:10,height:12};
const cropBitmap=new c.Bitmap({getImage:()=>cropImage});
cropBitmap.x=17;cropBitmap.y=-5;
const cropCalls=[], cropContext={drawImage(...args){cropCalls.push(args);}};
for (const rect of [null,new c.Rectangle(2,3,4,5),new c.Rectangle(-2,-3,15,18),new c.Rectangle(8,10,5,6)]) {
  cropBitmap.sourceRect=rect;cropCalls.length=0;
  cropBitmap.draw(cropContext);cropBitmap._drawBitmapFast(cropContext);
  const expected=cropCalls[0].slice();
  const offset=rect?5:1;
  expected[offset]+=cropBitmap.x;expected[offset+1]+=cropBitmap.y;
  assert.deepEqual(cropCalls[1],expected);
}

// Mini-program Touch supplies pixel coordinates, including the DPR factor.
const coordinateStage=stage();
coordinateStage.mouseMoveOutside=true;
const coordinateEvents=[];
coordinateStage.on('stagemousedown',e=>coordinateEvents.push([e.stageX,e.stageY,e.rawX,e.rawY]));
coordinateStage.on('stagemousemove',e=>coordinateEvents.push([e.stageX,e.stageY,e.rawX,e.rawY]));
assert.equal(c.Touch.enable(coordinateStage,{pixelRatio:2}),true);
const coordinateTouch=(type,x,y)=>c.Touch.handleEvent(coordinateStage,{type,changedTouches:[{identifier:1,x,y}]});
coordinateTouch('touchstart',10,15);
coordinateTouch('touchmove',-2,110);
assert.deepEqual(coordinateEvents,[[20,30,20,30],[0,199,-4,220]]);
coordinateTouch('touchend',-2,110);
coordinateStage.dispose();

// The generated map must decode every Animate Base64 command character.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
assert.equal(Object.keys(c.Graphics.BASE_64).length,64);
for(let i=0;i<64;i++) assert.equal(c.Graphics.BASE_64[alphabet[i]],i);

c.performance.enable=true;
const metricsStage=stage(), text=new c.Text('one\ntwo'); metricsStage.addChild(text);
metricsStage.update();
assert.equal(c.performance.drawCount,1);
assert.equal(c.performance.drawCalls,2);
metricsStage.update(); assert.equal(c.performance.drawCalls,0);
assert.ok(c.performance.getMetrics().frameTimeP95 >= 0);
c.performance.enable=false;
console.log('Render, touch, cache, resource and RAF regressions passed');
