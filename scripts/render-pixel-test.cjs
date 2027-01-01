const assert = require('node:assert/strict');
const {createCanvas} = require('@napi-rs/canvas');
global.wx = {createOffscreenCanvas: ({width,height}) => createCanvas(width,height)};
const c = require('../dist/index.js');

function scene() {
  const canvas=createCanvas(160,120), stage=new c.Stage(canvas);
  stage.tickOnUpdate=false; stage._cacheManager.staticFrames=2;
  const image=createCanvas(12,12), ctx=image.getContext('2d');
  ctx.fillStyle='#fc0'; ctx.fillRect(0,0,6,12);
  ctx.fillStyle='#36f'; ctx.fillRect(6,0,6,12);
  const background=new c.Shape(); background.graphics.beginFill('#f4f4f4').drawRect(0,0,160,120);
  background.setBounds(0,0,160,120); background.on('click',()=>{}); // Keep a live backdrop.
  stage.addChild(background);
  const group=new c.Container(); group.x=10; group.y=10;
  group.addChild(new c.Bitmap(image)); stage.addChild(group);
  const moving=new c.Bitmap(image); moving.x=35; moving.y=25; stage.addChild(moving);
  const matrix=new c.Bitmap(image); matrix.transformMatrix=new c.Matrix2D(1,0,0,1,80,10); stage.addChild(matrix);
  const sprite=new c.Sprite(new c.SpriteSheet({images:[image],frames:[[0,0,12,12]]}));
  sprite.gotoAndStop(0); sprite.x=110; sprite.y=10; stage.addChild(sprite);
  const manual=new c.Bitmap(image); manual.x=15; manual.y=70; manual.cache(0,0,12,12,2); stage.addChild(manual);
  const live=new c.Bitmap(image); live.x=50; live.y=70; stage.addChild(live);
  const unknownGroup=new c.Container(); unknownGroup.x=100; unknownGroup.y=70;
  unknownGroup.addChild(new c.Bitmap(image));
  const unknown=new c.Shape(); unknown.graphics.append({exec(ctx) {ctx.fillStyle='#e24';ctx.fillRect(25,0,12,12);}});
  unknownGroup.addChild(unknown); stage.addChild(unknownGroup);
  return {stage,canvas,image,group,moving,matrix,sprite,manual,live,unknownGroup};
}

function compare(a,b,label) {
  c.performance.phase2=true; a.stage.update();
  c.performance.phase2=false; b.stage.update();
  assert.deepEqual(a.canvas.getContext('2d').getImageData(0,0,160,120).data,
    b.canvas.getContext('2d').getImageData(0,0,160,120).data, label);
}

// Unknown bounds must not make the rest of the subtree's cache unsafe.
const a=scene(), b=scene();
for (let i=0;i<4;i++) compare(a,b,`warmup ${i}`);
assert.ok(a.group._autoCache);
for (const s of [a,b]) {s.group.x=20; s.unknownGroup.x=110;}
compare(a,b,'cached translation and an unbounded child');
assert.ok(a.group._autoCache);
// Remove unknown-bounds nodes to exercise actual dirty-rectangle clipping.
for (const s of [a,b]) s.stage.removeChild(s.unknownGroup);
compare(a,b,'remove subtree');
for (const s of [a,b]) {s.moving.x=40; s.moving.y=30;}
compare(a,b,'overlapping dirty regions');
assert.equal(a.stage._dirtyRegionManager.fullRender,false);
for (const s of [a,b]) s.matrix.transformMatrix.setValues(-1,0,0,1,92,10);
compare(a,b,'matrix reflection with unchanged bounds');
for (const s of [a,b]) {
  const next=createCanvas(12,12); const ctx=next.getContext('2d');ctx.fillStyle='#a2f';ctx.fillRect(0,0,12,12);
  s.sprite.spriteSheet=new c.SpriteSheet({images:[next],frames:[[0,0,12,12]]});
}
compare(a,b,'same-sized spritesheet replacement');
for (const s of [a,b]) {
  const ctx=s.image.getContext('2d');ctx.fillStyle='#0d7';ctx.fillRect(0,0,12,12);
  s.manual.updateCache(); s.live.invalidate(); s.moving.invalidate();
  s.matrix.invalidate(); s.sprite.invalidate(); s.group.children[0].invalidate();
}
compare(a,b,'manual cache and external canvas update');
for (const s of [a,b]) s.stage.clear();
compare(a,b,'clear then redraw');
for (const s of [a,b]) {s.canvas.width=160; s.stage.invalidate();}
compare(a,b,'same-size canvas reset with explicit invalidation');
for (const s of [a,b]) s.canvas.width=180;
compare(a,b,'canvas resize');
for (const s of [a,b]) {s.stage.scaleX=s.stage.scaleY=2;}
compare(a,b,'DPR change');
for (let i=0;i<4;i++) compare(a,b,`DPR cache warmup ${i}`);
a.stage.dispose(); b.stage.dispose();

// On an opaque Stage, a flattened group can be reused for translations.
// With inherited transparency, source-over must still happen per child.
function alphaScene() {
  const canvas=createCanvas(160,120), stage=new c.Stage(canvas);
  stage.tickOnUpdate=false; stage._cacheManager.staticFrames=1;
  const image=createCanvas(20,20), ctx=image.getContext('2d');
  ctx.fillStyle='#f00'; ctx.fillRect(0,0,20,20);
  const outer=new c.Container(), inner=new c.Container();
  inner.addChild(new c.Bitmap(image),new c.Bitmap(image).set({x:10}));
  outer.addChild(inner); stage.addChild(outer);
  return {stage,canvas,outer,inner};
}
const alphaA=alphaScene(), alphaB=alphaScene();
for (let i=0;i<4;i++) compare(alphaA,alphaB,'alpha warmup '+i);
assert.ok(alphaA.outer._autoCache || alphaA.inner._autoCache);
for (const s of [alphaA,alphaB]) s.outer.alpha=0.5;
for (let i=0;i<4;i++) compare(alphaA,alphaB,'inherited container alpha '+i);
assert.ok(!alphaA.outer._autoCache && !alphaA.inner._autoCache);
for (const s of [alphaA,alphaB]) {s.outer.alpha=1;s.stage.alpha=0.5;}
for (let i=0;i<4;i++) compare(alphaA,alphaB,'inherited Stage alpha '+i);
for (const s of [alphaA,alphaB]) {s.stage.alpha=1;s.stage.shadow=new c.Shadow('#000',35,10,5);}
compare(alphaA,alphaB,'Stage shadow');
for (const s of [alphaA,alphaB]) s.stage.shadow=null;
compare(alphaA,alphaB,'removed Stage shadow');
for (const s of [alphaA,alphaB]) s.inner.shadow=new c.Shadow('#000',35,10,5);
compare(alphaA,alphaB,'object shadow');
for (const s of [alphaA,alphaB]) s.inner.shadow=null;
compare(alphaA,alphaB,'removed object shadow');
for (const s of [alphaA,alphaB]) {s.stage.drawRect=new c.Rectangle(0,0,5,5);s.inner.x=70;}
compare(alphaA,alphaB,'restricted draw');
for (const s of [alphaA,alphaB]) s.stage.drawRect=null;
compare(alphaA,alphaB,'removed drawRect');
// Removing a nested object with an out-of-bounds shadow must clear all old pixels.
for (const s of [alphaA,alphaB]) {
  const bitmap=new c.Bitmap(createCanvas(12,12));
  bitmap.image.getContext('2d').fillRect(0,0,12,12);
  bitmap.shadow=new c.Shadow('#000',40,0,6);
  s.inner.addChild(bitmap); s.removedShadow=bitmap;
}
compare(alphaA,alphaB,'nested shadow added');
for (const s of [alphaA,alphaB]) s.inner.removeChild(s.removedShadow);
compare(alphaA,alphaB,'nested shadow removed');
alphaA.stage.dispose(); alphaB.stage.dispose();
c.performance.phase2=true;
// Vector shapes without explicit bounds: verify dirty clipping against live drawing.
function vectorScene() {
  const canvas=createCanvas(160,120), stage=new c.Stage(canvas);
  stage.tickOnUpdate=false; stage.cacheBudgetPixels=0;
  const group=new c.Container(), shape=new c.Shape(), far=new c.Shape();
  shape.graphics.setStrokeStyle(2,'round','round',2).beginStroke('#c25').beginFill('#36f')
    .moveTo(0,0).quadraticCurveTo(12,-8,24,0).bezierCurveTo(30,8,24,20,0,16).closePath();
  shape.x=20; shape.y=30;
  far.graphics.beginFill('#0a7').drawEllipse(0,0,18,12); far.x=120; far.y=90;
  group.addChild(shape,far); stage.addChild(group);
  return {canvas,stage,shape,group};
}
const va=vectorScene(), vb=vectorScene();
compare(va,vb,'automatic vector bounds warmup');
for (const s of [va,vb]) {s.shape.x+=8;s.shape.rotation=10;}
compare(va,vb,'automatic bounds transform and stroke');
assert.equal(va.stage._dirtyRegionManager.fullRender,false);
for (const s of [va,vb]) s.shape.graphics.clear().beginFill('#09c').drawRect(-4,-3,18,18);
compare(va,vb,'automatic bounds changing graphics');
for (const s of [va,vb]) s.shape.graphics.command.w=22;
compare(va,vb,'automatic bounds mutable command');
for (const s of [va,vb]) s.group.removeChild(s.shape);
compare(va,vb,'automatic bounds removal');
va.stage.dispose(); vb.stage.dispose();
// Nested world-space bounds and visibility must match full rendering.
function nestedScene() {
  const canvas=createCanvas(160,120), stage=new c.Stage(canvas);
  stage.tickOnUpdate=false; stage.cacheBudgetPixels=0;
  const root=new c.Container(), inner=new c.Container(), shape=new c.Shape(), bitmap=new c.Bitmap(createCanvas(12,12));
  bitmap.image.getContext('2d').fillRect(0,0,12,12);
  root.x=40; root.y=30; inner.rotation=15; inner.scaleX=1.2; inner.skewY=5;
  shape.graphics.beginFill('#36f').drawRect(-5,-5,16,16); bitmap.x=18; bitmap.y=10;
  inner.addChild(shape,bitmap); root.addChild(inner); stage.addChild(root);
  return {stage,canvas,root,inner,shape,bitmap};
}
const na=nestedScene(), nb=nestedScene();
compare(na,nb,'nested baseline'); compare(na,nb,'nested unchanged');
for (const [label,mutate] of [
  ['ancestor rotation',s=>{s.root.rotation=20;}],
  ['nested matrix',s=>{s.inner.transformMatrix=new c.Matrix2D(1,0.2,0.1,1,10,5);}],
  ['matrix mutation',s=>{s.inner.transformMatrix.tx+=9;}],
  ['empty group',s=>{s.shape.visible=false;s.bitmap.visible=false;}],
  ['visible again',s=>{s.shape.visible=true;s.bitmap.visible=true;}],
  ['parent alpha zero',s=>{s.root.alpha=0;}],
  ['parent alpha restored',s=>{s.root.alpha=1;}],
]) {
  mutate(na); mutate(nb); compare(na,nb,label);
}
na.stage.dispose(); nb.stage.dispose();
// Compare actual pixel-based hit results with/without the broad phase.
const hs=new c.Stage(createCanvas(160,120)), himage=createCanvas(20,20);
himage.getContext('2d').fillRect(5,5,10,10);
const hgroup=new c.Container(), hb=new c.Bitmap(himage);
hgroup.x=40;hgroup.y=30;hgroup.rotation=20;hb.scaleX=-1.5;
hgroup.addChild(hb);hs.addChild(hgroup);
function compareHits(label) {
  for (let y=0;y<120;y+=3) for (let x=0;x<160;x+=3) {
    c.performance.phase2=false;const expected=hs.getObjectsUnderPoint(x,y);
    c.performance.phase2=true;const actual=hs.getObjectsUnderPoint(x,y);
    assert.deepEqual(actual.map(o=>o.id),expected.map(o=>o.id),label+' '+x+','+y);
  }
}
compareHits('rotated mirrored bitmap');
hb.sourceRect=new c.Rectangle(2,2,12,12);compareHits('source rectangle');
hb.sourceRect=null;hb.hitArea=new c.Bitmap(himage).set({x:8,y:-4});compareHits('hitArea');
hb.hitArea=null;hb.mask=new c.Shape();hb.mask.graphics.beginFill('#000').drawRect(-8,0,12,20);
compareHits('mask');hs.dispose();
// Automatic cache fallback must not change samples when the world transform changes.
const ra=alphaScene(), rb=alphaScene();
for (let i=0;i<4;i++) compare(ra,rb,'aligned cache warmup '+i);
assert.ok(ra.outer._autoCache);
for (const [label,mutate] of [
  ['fractional translation',s=>{s.outer.x=0.5;}],
  ['rotation',s=>{s.outer.x=25;s.outer.rotation=18;}],
  ['non-uniform scale',s=>{s.outer.rotation=0;s.outer.scaleX=1.5;}],
  ['aligned transform restored',s=>{s.outer.scaleX=1;}],
  ['pixel snapping',s=>{s.stage.snapToPixelEnabled=true;s.stage.scaleX=s.stage.scaleY=3;s.inner.x=0.51;s.inner.snapToPixel=true;}],
]) {
  mutate(ra);mutate(rb);
  for (let i=0;i<3;i++) compare(ra,rb,label+' '+i);
}
ra.stage.dispose();rb.stage.dispose();
// Compare real Canvas pixels for sourceRect clipping with the fast path disabled.
const cropSource=createCanvas(12,12);
const cropCtx=cropSource.getContext('2d');cropCtx.fillStyle='#e65';cropCtx.fillRect(0,0,12,12);
cropCtx.fillStyle='#4a8';cropCtx.fillRect(3,4,5,6);
for(const rect of [null,new c.Rectangle(1,2,6,7),new c.Rectangle(-2,-3,16,18),new c.Rectangle(8,9,6,7)]){
  const a=createCanvas(40,40),b=createCanvas(40,40);
  const bmp=new c.Bitmap(cropSource);bmp.x=11;bmp.y=8;bmp.sourceRect=rect;
  const ac=a.getContext('2d'),bc=b.getContext('2d');
  bmp._drawBitmapFast(ac);
  bc.translate(bmp.x,bmp.y);bmp.draw(bc);
  assert.deepEqual(ac.getImageData(0,0,40,40).data,bc.getImageData(0,0,40,40).data);
}
console.log('Canvas2D optimized/full-render pixel comparisons passed');
