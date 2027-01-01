/*
 * Stage
 * Visit http://createjs.com/ for documentation, updates and examples.
 *
 * Copyright (c) 2010 gskinner.com, inc.
 *
 * Permission is hereby granted, free of charge, to any person
 * obtaining a copy of this software and associated documentation
 * files (the "Software"), to deal in the Software without
 * restriction, including without limitation the rights to use,
 * copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the
 * Software is furnished to do so, subject to the following
 * conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
 * OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
 * HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
 * WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
 * FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
 * OTHER DEALINGS IN THE SOFTWARE.
 */

/**
 * @module EaselJS
 */

// namespace:
import createjs from "../../createjs/createjs";
// import regeneratorRuntime from '../../regenerator-runtime';
(function () {
	"use strict";


	// constructor:
	/**
	 * A stage is the root level {{#crossLink "Container"}}{{/crossLink}} for a display list. Each time its {{#crossLink "Stage/tick"}}{{/crossLink}}
	 * method is called, it will render its display list to its target canvas.
	 *
	 * <h4>Example</h4>
	 * This example creates a stage, adds a child to it, then uses {{#crossLink "Ticker"}}{{/crossLink}} to update the child
	 * and redraw the stage using {{#crossLink "Stage/update"}}{{/crossLink}}.
	 *
	 *      var stage = new createjs.Stage("canvasElementId");
	 *      var image = new createjs.Bitmap("imagePath.png");
	 *      stage.addChild(image);
	 *      createjs.Ticker.addEventListener("tick", handleTick);
	 *      function handleTick(event) {
	 *          image.x += 10;
	 *          stage.update();
	 *      }
	 *
	 * @class Stage
	 * @extends Container
	 * @constructor
	 * @param {HTMLCanvasElement | String | Object} canvas A canvas object that the Stage will render to, or the string id
	 * of a canvas object in the current document.
	 **/
	function Stage(canvas,w,h) {
		this.Container_constructor();


		// public properties:
		/**
		 * Indicates whether the stage should automatically clear the canvas before each render. You can set this to <code>false</code>
		 * to manually control clearing (for generative art, or when pointing multiple stages at the same canvas for
		 * example).
		 *
		 * <h4>Example</h4>
		 *
		 *      var stage = new createjs.Stage("canvasId");
		 *      stage.autoClear = false;
		 *
		 * @property autoClear
		 * @type Boolean
		 * @default true
		 **/
		this.autoClear = true;

		/**
		 * The canvas the stage will render to. Multiple stages can share a single canvas, but you must disable autoClear for all but the
		 * first stage that will be ticked (or they will clear each other's render).
		 *
		 * When changing the canvas property you must disable the events on the old canvas, and enable events on the
		 * new canvas or mouse events will not work as expected. For example:
		 *
		 *      myStage.enableDOMEvents(false);
		 *      myStage.canvas = anotherCanvas;
		 *      myStage.enableDOMEvents(true);
		 *
		 * @property canvas
		 * @type HTMLCanvasElement | Object
		 **/
		this.canvas = canvas;
		this.ctx = this.canvas.getContext("2d");
		// this.canvas = {width:w,height:h};

		/**
		 * The current mouse X position on the canvas. If the mouse leaves the canvas, this will indicate the most recent
		 * position over the canvas, and mouseInBounds will be set to false.
		 * @property mouseX
		 * @type Number
		 * @readonly
		 **/
		this.mouseX = 0;

		/**
		 * The current mouse Y position on the canvas. If the mouse leaves the canvas, this will indicate the most recent
		 * position over the canvas, and mouseInBounds will be set to false.
		 * @property mouseY
		 * @type Number
		 * @readonly
		 **/
		this.mouseY = 0;

		/**
		 * Specifies the area of the stage to affect when calling update. This can be use to selectively
		 * re-draw specific regions of the canvas. If null, the whole canvas area is drawn.
		 * @property drawRect
		 * @type {Rectangle}
		 */
		this.drawRect = null;

		/**
		 * Indicates whether display objects should be rendered on whole pixels. You can set the
		 * {{#crossLink "DisplayObject/snapToPixel"}}{{/crossLink}} property of
		 * display objects to false to enable/disable this behaviour on a per instance basis.
		 * @property snapToPixelEnabled
		 * @type Boolean
		 * @default false
		 **/
		this.snapToPixelEnabled = false;

		/**
		 * Indicates whether the mouse is currently within the bounds of the canvas.
		 * @property mouseInBounds
		 * @type Boolean
		 * @default false
		 **/
		this.mouseInBounds = false;

		/**
		 * If true, tick callbacks will be called on all display objects on the stage prior to rendering to the canvas.
		 * @property tickOnUpdate
		 * @type Boolean
		 * @default true
		 **/
		this.tickOnUpdate = true;

		/**
		 * If true, mouse move events will continue to be called when the mouse leaves the target canvas. See
		 * {{#crossLink "Stage/mouseInBounds:property"}}{{/crossLink}}, and {{#crossLink "MouseEvent"}}{{/crossLink}}
		 * x/y/rawX/rawY.
		 * @property mouseMoveOutside
		 * @type Boolean
		 * @default false
		 **/
		this.mouseMoveOutside = false;


		/**
		 * Prevents selection of other elements in the html page if the user clicks and drags, or double clicks on the canvas.
		 * This works by calling `preventDefault()` on any mousedown events (or touch equivalent) originating on the canvas.
		 * @property preventSelection
		 * @type Boolean
		 * @default true
		 **/
		this.preventSelection = true;

		/**
		 * The hitArea property is not supported for Stage.
		 * @property hitArea
		 * @type {DisplayObject}
		 * @default null
		 */


		// private properties:
		/**
		 * Holds objects with data for each active pointer id. Each object has the following properties:
		 * x, y, event, target, overTarget, overX, overY, inBounds, posEvtObj (native event that last updated position)
		 * @property _pointerData
		 * @type {Object}
		 * @private
		 */
		this._pointerData = {};

		/**
		 * Number of active pointers.
		 * @property _pointerCount
		 * @type {Object}
		 * @private
		 */
		this._pointerCount = 0;

		/**
		 * The ID of the primary pointer.
		 * @property _primaryPointerID
		 * @type {Object}
		 * @private
		 */
		this._primaryPointerID = null;

		/**
		 * @property _mouseOverIntervalID
		 * @protected
		 * @type Number
		 **/
		this._mouseOverIntervalID = null;

		/**
		 * @property _nextStage
		 * @protected
		 * @type Stage
		 **/
		this._nextStage = null;

		/**
		 * @property _prevStage
		 * @protected
		 * @type Stage
		 **/
		this._prevStage = null;

		// Flat structural list used for fast counting/inspection and invalidated by
		// Container mutations. Drawing uses the cached per-container command lists
		// so masks, alpha and composite semantics remain unchanged.
		this._stageRenderList = [];
		this._stageRenderListDirty = true;
		this._dirtyRegionManager = new createjs.DirtyRegionManager();
		this._cacheManager = new createjs.CacheManager();
		this._phase2States = {};
		this._phase2Frame = 0;
		this._phase2FirstRender = true;
		this._phase2WasEnabled = false;
		this._phase2StageVersion = -1;
		this._phase2StageProps = null;
		this._dirtyRenderManager = null;


		// initialize:
		// this.enableDOMEvents(true);
		this.enableDOMEvents(false);
	}
	var p = createjs.extend(Stage, createjs.Container);

	// events:
	/**
	 * Dispatched when the user moves the mouse over the canvas.
	 * See the {{#crossLink "MouseEvent"}}{{/crossLink}} class for a listing of event properties.
	 * @event stagemousemove
	 * @since 0.6.0
	 */

	/**
	 * Dispatched when the user presses their left mouse button on the canvas. See the {{#crossLink "MouseEvent"}}{{/crossLink}}
	 * class for a listing of event properties.
	 * @event stagemousedown
	 * @since 0.6.0
	 */

	/**
	 * Dispatched when the user the user presses somewhere on the stage, then releases the mouse button anywhere that the page can detect it (this varies slightly between browsers).
	 * You can use {{#crossLink "Stage/mouseInBounds:property"}}{{/crossLink}} to check whether the mouse is currently within the stage bounds.
	 * See the {{#crossLink "MouseEvent"}}{{/crossLink}} class for a listing of event properties.
	 * @event stagemouseup
	 * @since 0.6.0
	 */

	/**
	 * Dispatched when the mouse moves from within the canvas area (mouseInBounds == true) to outside it (mouseInBounds == false).
	 * This is currently only dispatched for mouse input (not touch). See the {{#crossLink "MouseEvent"}}{{/crossLink}}
	 * class for a listing of event properties.
	 * @event mouseleave
	 * @since 0.7.0
	 */

	/**
	 * Dispatched when the mouse moves into the canvas area (mouseInBounds == false) from outside it (mouseInBounds == true).
	 * This is currently only dispatched for mouse input (not touch). See the {{#crossLink "MouseEvent"}}{{/crossLink}}
	 * class for a listing of event properties.
	 * @event mouseenter
	 * @since 0.7.0
	 */

	/**
	 * Dispatched each update immediately before the tick event is propagated through the display list.
	 * You can call preventDefault on the event object to cancel propagating the tick event.
	 * @event tickstart
	 * @since 0.7.0
	 */

	/**
	 * Dispatched each update immediately after the tick event is propagated through the display list. Does not fire if
	 * tickOnUpdate is false. Precedes the "drawstart" event.
	 * @event tickend
	 * @since 0.7.0
	 */

	/**
	 * Dispatched each update immediately before the canvas is cleared and the display list is drawn to it.
	 * You can call preventDefault on the event object to cancel the draw.
	 * @event drawstart
	 * @since 0.7.0
	 */

	/**
	 * Dispatched each update immediately after the display list is drawn to the canvas and the canvas context is restored.
	 * @event drawend
	 * @since 0.7.0
	 */


	// getter / setters:
	/**
	 * Specifies a target stage that will have mouse / touch interactions relayed to it after this stage handles them.
	 * This can be useful in cases where you have multiple layered canvases and want user interactions
	 * events to pass through. For example, this would relay mouse events from topStage to bottomStage:
	 *
	 *      topStage.nextStage = bottomStage;
	 *
	 * To disable relaying, set nextStage to null.
	 * 
	 * MouseOver, MouseOut, RollOver, and RollOut interactions are also passed through using the mouse over settings
	 * of the top-most stage, but are only processed if the target stage has mouse over interactions enabled.
	 * Considerations when using roll over in relay targets:<OL>
	 * <LI> The top-most (first) stage must have mouse over interactions enabled (via enableMouseOver)</LI>
	 * <LI> All stages that wish to participate in mouse over interaction must enable them via enableMouseOver</LI>
	 * <LI> All relay targets will share the frequency value of the top-most stage</LI>
	 * </OL>
	 * To illustrate, in this example the targetStage would process mouse over interactions at 10hz (despite passing
	 * 30 as it's desired frequency):
	 * 	topStage.nextStage = targetStage;
	 * 	topStage.enableMouseOver(10);
	 * 	targetStage.enableMouseOver(30);
	 * 
	 * If the target stage's canvas is completely covered by this stage's canvas, you may also want to disable its
	 * DOM events using:
	 * 
	 *	targetStage.enableDOMEvents(false);
	 * 
	 * @property nextStage
	 * @type {Stage}
	 **/
	p._get_nextStage = function () {
		return this._nextStage;
	};
	p._set_nextStage = function (value) {
		if (this._nextStage) {
			this._nextStage._prevStage = null;
		}
		if (value) {
			value._prevStage = this;
		}
		this._nextStage = value;
	};

	try {
		Object.defineProperties(p, {
			cacheBudgetPixels: {
				get: function() { return this._cacheManager.maxTotalCachePixels; },
				set: function(value) {
					if (!isFinite(value) || value < 0) { throw new RangeError("cacheBudgetPixels must be finite and nonnegative"); }
					this._cacheManager.clear(); this._cacheManager.maxTotalCachePixels=value; this._phase2FirstRender=true;
				}
			},
			nextStage: {
				get: p._get_nextStage,
				set: p._set_nextStage
			}
		});
	} catch (e) {} // TODO: use Log


	// public methods:
	/**
	 * Each time the update method is called, the stage will call {{#crossLink "Stage/tick"}}{{/crossLink}}
	 * unless {{#crossLink "Stage/tickOnUpdate:property"}}{{/crossLink}} is set to false,
	 * and then render the display list to the canvas.
	 *
	 * @method update
	 * @param {Object} [props] Props object to pass to `tick()`. Should usually be a {{#crossLink "Ticker"}}{{/crossLink}} event object, or similar object with a delta property.
	 **/
	p.update = function (props) {
		if (!this.canvas) { return; }
		var perf=createjs.performance, measure=perf && (perf.enable || perf.debug);
		if (perf) { perf._active=!!measure; perf._drawCount=perf._canvasDrawCalls=0; }
		var updateStart=measure ? perf._now() : 0;
		if (this.tickOnUpdate) { this.tick(props); }
		if (!this.canvas || this.dispatchEvent("drawstart", false, true) === false || !this.canvas) {
			if (perf) { perf._active=false; } return;
		}
		var phase2=perf && perf.phase2 !== false;
		if (phase2) { this._phase2WasEnabled=true; }
		else if (this._phase2WasEnabled) { this._disablePhase2(); }
		createjs.DisplayObject._snapToPixelEnabled = this.snapToPixelEnabled;
		var dirty=null;
		if (phase2) {
			// Shared Graphics and nested Container bounds can be queried many
			// times during one prepare pass. Reuse one synchronous snapshot.
			var graphics=createjs.Graphics, oldPass=graphics._boundsPass;
			graphics._boundsPass={};
			try { dirty=this._preparePhase2(); }
			finally { graphics._boundsPass=oldPass; }
		}
		var updateTime=measure ? perf._now()-updateStart : 0;
		var renderStart=measure ? perf._now() : 0;
		if (dirty && !dirty.fullRender && dirty.regions.length === 0) {
			this.dispatchEvent("drawend");
			if (measure) {
				perf._setPhase2Metrics(dirty,false,this._cacheManager.cacheObjectCount,0,this._stageRenderList.length,this._cacheManager.totalCachePixels);
				perf._snapshot(updateTime,perf._now()-renderStart,this._stageRenderList.length);
			}
			if (perf) { perf._active=false; }
			return;
		}
		var r = this.drawRect;
		// var ctx =this.canvas.getContext("2d");
		var ctx =this.ctx;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		if (this.autoClear) {
			if (dirty && !dirty.fullRender) {
				for (var i=0; i<dirty.regions.length; i++) { var region=dirty.regions[i]; ctx.clearRect(region.x,region.y,region.width,region.height); }
			} else if (r) { ctx.clearRect(r.x, r.y, r.width, r.height); }
			else { ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
		}
		// count++
		// console.log(count)
		ctx.save();
		try {
		if (dirty && !dirty.fullRender) {
			ctx.beginPath();
			for (i=0; i<dirty.regions.length; i++) { region=dirty.regions[i]; ctx.rect(region.x,region.y,region.width,region.height); }
			ctx.clip();
		} else if (this.drawRect) {
			ctx.beginPath();
			ctx.rect(r.x, r.y, r.width, r.height);
			ctx.clip();
		}
		this.updateContext(ctx);
		this._dirtyRenderManager=dirty && !dirty.fullRender ? dirty : null;
		if (createjs.BitmapBatchRenderer && createjs.BitmapBatchRenderer._shared) { createjs.BitmapBatchRenderer._shared.batchCount=0; }
		// this.ctx.drawImage(getApp().globalData.img,0,0);
		this.draw(ctx, false);
		} catch (error) {
			this._phase2FirstRender=true;
			throw error;
		} finally {
			this._dirtyRenderManager=null;
			ctx.restore();
			if (perf) { perf._active=false; }
		}
		this.dispatchEvent("drawend");
		if (measure) {
			if (this._stageRenderListDirty) { this._rebuildStageRenderList(); }
			perf._setPhase2Metrics(dirty,!dirty || dirty.fullRender,this._cacheManager.cacheObjectCount,
				createjs.BitmapBatchRenderer._shared ? createjs.BitmapBatchRenderer._shared.batchCount : 0,this._stageRenderList.length,this._cacheManager.totalCachePixels);
			perf._snapshot(updateTime, perf._now()-renderStart, this._stageRenderList.length);
		}
		if (perf) { perf._active=false; }
	};

	/** Detects visual changes, updates auto caches, and returns dirty regions. @private */
	p._preparePhase2 = function() {
		var manager=this._dirtyRegionManager, canvas=this.canvas;
		manager.reset(canvas.width,canvas.height);
		var content=this._getPhase2ContentVersion();
		if (this._phase2Width!==canvas.width || this._phase2Height!==canvas.height || this._phase2Content!==content) {
			manager.setFullRender();
			this._phase2Width=canvas.width; this._phase2Height=canvas.height; this._phase2Content=content;
		}
		var unsafeStage=!!(!this.autoClear || this.drawRect || this.shadow || this.mask || this.compositeOperation || this.filters ||
			this.snapToPixelEnabled || this.updateContext!==createjs.DisplayObject.prototype.updateContext ||
			this.draw!==p.draw);
		var stageProps=this._phase2StageProps;
		// A previous clipped/non-clearing/effect frame can leave pixels outside
		// today's dirty rectangles, even if every child is unchanged.
		if (unsafeStage || (stageProps && stageProps.unsafe)) { manager.setFullRender(); }
		if (!stageProps || stageProps.x!==this.x || stageProps.y!==this.y || stageProps.scaleX!==this.scaleX ||
			stageProps.scaleY!==this.scaleY || stageProps.rotation!==this.rotation || stageProps.skewX!==this.skewX ||
			stageProps.skewY!==this.skewY || stageProps.regX!==this.regX || stageProps.regY!==this.regY ||
			stageProps.alpha!==this.alpha || stageProps.visible!==this.visible || stageProps.matrix!==this._matrixSignature(this.transformMatrix) ||
			stageProps.snapToPixelEnabled!==this.snapToPixelEnabled || stageProps.snapToPixel!==this.snapToPixel ||
			stageProps.unsafe!==unsafeStage || unsafeStage) {
			manager.setFullRender();
			stageProps=this._phase2StageProps=stageProps || {};
			stageProps.x=this.x; stageProps.y=this.y; stageProps.scaleX=this.scaleX; stageProps.scaleY=this.scaleY;
			stageProps.rotation=this.rotation; stageProps.skewX=this.skewX; stageProps.skewY=this.skewY;
			stageProps.regX=this.regX; stageProps.regY=this.regY; stageProps.alpha=this.alpha; stageProps.visible=this.visible;
			stageProps.matrix=this._matrixSignature(this.transformMatrix); stageProps.snapToPixelEnabled=this.snapToPixelEnabled;
			stageProps.snapToPixel=this.snapToPixel; stageProps.unsafe=unsafeStage;
		}
		// Detect advanced direct edits to the public children arrays before relying
		// on the structural flat list.
		this._getRenderList();
		for (var cachedIndex=0; cachedIndex<this._stageRenderList.length; cachedIndex++) {
			var cachedObject=this._stageRenderList[cachedIndex];
			if (cachedObject._getRenderList) { cachedObject._getRenderList(); }
		}
		if (this._phase2StageVersion !== this._displayListVersion) {
			manager.setFullRender();
			this._phase2StageVersion=this._displayListVersion;
		}
		if (this._stageRenderListDirty) { this._rebuildStageRenderList(); }
		var list=this._stageRenderList;
		// Resolve synchronized MovieClips before bounds/content comparison.
		for (var i=0; i<list.length; i++) { if (list[i]._updateState) { list[i]._updateState(); } }
		if (this._stageRenderListDirty) { this._rebuildStageRenderList(); list=this._stageRenderList; }

		var frame=++this._phase2Frame, states=this._phase2States, changed={};
		var stageMatrix=this._phase2Matrix;
		var sa=stageMatrix.a,sb=stageMatrix.b,sc=stageMatrix.c,sd=stageMatrix.d,stx=stageMatrix.tx,sty=stageMatrix.ty;
		this.getMatrix(stageMatrix);
		var stageMatrixChanged=sa!==stageMatrix.a || sb!==stageMatrix.b || sc!==stageMatrix.c ||
			sd!==stageMatrix.d || stx!==stageMatrix.tx || sty!==stageMatrix.ty;
		var containerProto=createjs.Container.prototype, displayProto=createjs.DisplayObject.prototype;
		// Resolve matrices top-down; ordinary containers are measured bottom-up.
		for (i=0; i<list.length; i++) {
			var o=list[i], previous=states[o.id], next=previous && previous._next || {};
			next.xProp=o.x; next.yProp=o.y; next.scaleX=o.scaleX; next.scaleY=o.scaleY;
			next.rotation=o.rotation; next.skewX=o.skewX; next.skewY=o.skewY;
			next.regX=o.regX; next.regY=o.regY; next.alpha=o.alpha; next.visible=o.visible;
			next.parentId=o.parent ? o.parent.id : -1; next.content=o._getPhase2ContentVersion();
			next.image=o.image; var source=o.sourceRect;
			next.imageWidth=o.image && (o.image.width || o.image.naturalWidth || 0);
			next.imageHeight=o.image && (o.image.height || o.image.naturalHeight || 0);
			next.spriteSheet=o.spriteSheet; next.graphics=o.graphics; next.matrix=this._matrixSignature(o.transformMatrix); next.snapToPixel=o.snapToPixel;
			next.sourceX=source&&source.x; next.sourceY=source&&source.y; next.sourceW=source&&source.width; next.sourceH=source&&source.height;
			var parent=o.parent, parentState=parent && states[parent.id];
			var parentReady=parent && (parent===this || parentState && parentState.seen===frame);
			var parentMatrix=parentReady ? parent._phase2Matrix : null;
			var localMatrixChanged=!previous || previous.xProp!==next.xProp || previous.yProp!==next.yProp ||
				previous.scaleX!==next.scaleX || previous.scaleY!==next.scaleY || previous.rotation!==next.rotation ||
				previous.skewX!==next.skewX || previous.skewY!==next.skewY || previous.regX!==next.regX || previous.regY!==next.regY ||
				previous.matrix!==next.matrix;
			next.localTransformChanged=localMatrixChanged || previous.alpha!==next.alpha ||
				previous.visible!==next.visible || previous.snapToPixel!==next.snapToPixel;
			var m=o._phase2Matrix;
			if (!localMatrixChanged && previous.parentId===next.parentId && parentReady &&
				!(parent===this ? stageMatrixChanged : parentState.worldChanged) &&
				o.getMatrix===displayProto.getMatrix && o.getConcatenatedMatrix===displayProto.getConcatenatedMatrix) {
				m.a=previous.wa; m.b=previous.wb; m.c=previous.wc; m.d=previous.wd; m.tx=previous.wtx; m.ty=previous.wty;
			} else if (parentMatrix) {
				o.getMatrix(m).prependMatrix(parentMatrix);
			} else {
				o.getConcatenatedMatrix(m);
				manager.setFullRender();
			}
			next.wa=m.a; next.wb=m.b; next.wc=m.c; next.wd=m.d; next.wtx=m.tx; next.wty=m.ty;
			next.worldChanged=!previous || previous.wa!==m.a || previous.wb!==m.b || previous.wc!==m.c ||
				previous.wd!==m.d || previous.wtx!==m.tx || previous.wty!==m.ty;
			next.aggregate=!!(o.children && !o._bounds && !o.cacheCanvas &&
				o.draw===containerProto.draw && o.getBounds===containerProto.getBounds &&
				o._getBounds===containerProto._getBounds && o._updatePhase2Bounds===displayProto._updatePhase2Bounds);
			next.hasBounds=false;
			next.x=next.y=next.width=next.height=0;
			if (!next.aggregate) { o._updatePhase2Bounds(next,parentMatrix,true); }
			if (previous) { previous._next=null; }
			next._next=previous; next.seen=frame; next.object=o;
			states[o.id]=o._phase2GlobalBounds=next;
		}
		// World-space unions avoid measuring the same leaf for each ancestor.
		// Public getBounds() and special containers retain their original semantics.
		for (i=list.length-1; i>=0; i--) {
			o=list[i]; next=states[o.id]; previous=next._next;
			if (next.aggregate) { this._mergePhase2ChildBounds(o,next,states,frame); }
			if (!next.hasBounds && o.isVisible()) { manager.setFullRender(); }
			var transformChanged=next.localTransformChanged;
			var contentChanged=!previous || previous.content!==next.content || previous.image!==next.image || previous.spriteSheet!==next.spriteSheet || previous.graphics!==next.graphics ||
				previous.imageWidth!==next.imageWidth || previous.imageHeight!==next.imageHeight ||
				previous.sourceX!==next.sourceX || previous.sourceY!==next.sourceY || previous.sourceW!==next.sourceW || previous.sourceH!==next.sourceH;
			var structureChanged=!previous || previous.parentId!==next.parentId;
			var boundsChanged=!previous || previous.hasBounds!==next.hasBounds || (next.hasBounds &&
				(previous.x!==next.x || previous.y!==next.y || previous.width!==next.width || previous.height!==next.height));
			// Bounds-only changes can be local content changes (e.g. a dynamic
			// image wrapper), rather than a parent's transform. Invalidate caches.
			if (boundsChanged && !next.worldChanged && !next.aggregate) { contentChanged=true; }
			var localTransformChanged=transformChanged;
			transformChanged=transformChanged || boundsChanged;
			var isChanged=transformChanged || contentChanged || structureChanged;
			// Descendants already contribute their old/new rectangles. Changes to
			// their aggregate bounds alone must not dirty the entire container.
			if (o.children && !localTransformChanged && !contentChanged && !structureChanged) { isChanged=false; }
			o._displayDirty=structureChanged?3:(contentChanged?2:(transformChanged?1:0));
			next.trackable=o._isPhase2Trackable();
			// Effects such as shadows may extend beyond the object's measured bounds.
			// On removal, repaint their previous footprint as well.
			if (!next.trackable || (previous && !previous.trackable)) {
				manager.setFullRender(); isChanged=true; contentChanged=true;
			}
			if (isChanged) {
				changed[o.id]=contentChanged || structureChanged ? 2 : (localTransformChanged ? 1 : 0);
				if (previous && previous.hasBounds) { manager.addRect(previous); }
				if (next.hasBounds) { manager.addRect(next); }
				if (!next.hasBounds || (previous && !previous.hasBounds)) { manager.setFullRender(); }
			}
		}
		for (var id in states) {
			var state=states[id];
			if (state.seen===frame) { continue; }
			if (state.hasBounds && state.trackable) { manager.addRect(state); } else { manager.setFullRender(); }
			if (state.object) {
				this._cacheManager.release(state.object);
				if (state.object._phase2GlobalBounds===state) { state.object._phase2GlobalBounds=null; }
			}
			delete states[id];
		}
		if (this._phase2FirstRender) { manager.setFullRender(); this._phase2FirstRender=false; }
		manager.finalize();
		this._cacheManager.update(list,changed,true);
		return manager;
	};

	/** Conservative world-space bounds of a plain Container's drawn children. @private */
	p._mergePhase2ChildBounds = function(o,next,states,frame) {
		var left=Infinity, top=Infinity, right=-Infinity, bottom=-Infinity;
		for (var i=0; i<o.children.length; i++) {
			var child=o.children[i], state=states[child.id];
			if (!state || state.seen!==frame || child.parent!==o) { return; }
			if (!child.isVisible()) { continue; }
			if (!state.hasBounds) { return; }
			if (state.width<=0 || state.height<=0) { continue; }
			left=Math.min(left,state.x); top=Math.min(top,state.y);
			right=Math.max(right,state.x+state.width); bottom=Math.max(bottom,state.y+state.height);
		}
		if (left!==Infinity) {
			next.x=left; next.y=top; next.width=right-left; next.height=bottom-top;
		}
		next.hasBounds=true; // An all-hidden or empty Container draws nothing.
	};

	p._matrixSignature = function(matrix) {
		return matrix ? [matrix.a,matrix.b,matrix.c,matrix.d,matrix.tx,matrix.ty].join(",") : "";
	};

	/** Release internal render state when a page is unloaded. */
	p.dispose = function() {
		if (this._disposing || !this.canvas) { return; }
		this._disposing=true;
		try { createjs.Touch.disable(this); }
		finally {
			// A user pressup listener may dispose recursively or throw.
			this.enableMouseOver(0);
			this.enableDOMEvents(false);
			if (this._prevStage && this._prevStage._nextStage===this) { this._prevStage.nextStage=null; }
			this.nextStage=null;
			this._prevStage=null;
			if (createjs.Ticker) { createjs.Ticker.removeEventListener("tick",this); }
			this._disablePhase2();
			this.uncache();
			this.removeAllChildren();
			this.removeAllEventListeners();
			this._stageRenderList.length=0; this._renderList.length=0; this._tickList.length=0;
			this._pointerData={}; this._primaryPointerID=null; this._mouseOverTarget=null;
			this.canvas=this.ctx=null;
			this._disposing=false;
		}
	};

	/** Releases every internal optimization artifact for the documented fallback. @private */
	p._disablePhase2 = function() {
		for (var id in this._phase2States) {
			var state=this._phase2States[id];
			if (state.object) {
				this._cacheManager.release(state.object);
				if (state.object._phase2GlobalBounds===state) { state.object._phase2GlobalBounds=null; }
			}
		}
		this._phase2States={};
		this._phase2FirstRender=true;
		this._phase2StageVersion=-1;
		this._phase2StageProps=null;
		this._phase2WasEnabled=false;
		this._cacheManager.clear();
	};

	/** @private */
	p._rebuildStageRenderList = function() {
		var output=this._stageRenderList;
		output.length=0;
		function append(container) {
			var children=container.children;
			for (var i=0,l=children.length; i<l; i++) {
				var child=children[i];
				output.push(child);
				if (child.children) { append(child); }
			}
		}
		append(this);
		this._stageRenderListDirty=false;
		return output;
	};

	/**
	 * Draws the stage into the specified context ignoring its visible, alpha, shadow, and transform.
	 * Returns true if the draw was handled (useful for overriding functionality).
	 *
	 * NOTE: This method is mainly for internal use, though it may be useful for advanced uses.
	 * @method draw
	 * @param {CanvasRenderingContext2D} ctx The canvas 2D context object to draw into.
	 * @param {Boolean} [ignoreCache=false] Indicates whether the draw operation should ignore any current cache.
	 * For example, used for drawing the cache (to prevent it from simply drawing an existing cache back
	 * into itself).
	 **/
	p.draw = function (ctx, ignoreCache) {
		var result = this.Container_draw(ctx, ignoreCache);
		this.canvas._invalid = true;
		return result;
	};

	/**
	 * Propagates a tick event through the display list. This is automatically called by {{#crossLink "Stage/update"}}{{/crossLink}}
	 * unless {{#crossLink "Stage/tickOnUpdate:property"}}{{/crossLink}} is set to false.
	 *
	 * If a props object is passed to `tick()`, then all of its properties will be copied to the event object that is
	 * propagated to listeners.
	 *
	 * Some time-based features in EaselJS (for example {{#crossLink "Sprite/framerate"}}{{/crossLink}} require that
	 * a {{#crossLink "Ticker/tick:event"}}{{/crossLink}} event object (or equivalent object with a delta property) be
	 * passed as the `props` parameter to `tick()`. For example:
	 *
	 * 	Ticker.on("tick", handleTick);
	 * 	function handleTick(evtObj) {
	 * 		// clone the event object from Ticker, and add some custom data to it:
	 * 		var evt = evtObj.clone().set({greeting:"hello", name:"world"});
	 * 		
	 * 		// pass it to stage.update():
	 * 		myStage.update(evt); // subsequently calls tick() with the same param
	 * 	}
	 * 	
	 * 	// ...
	 * 	myDisplayObject.on("tick", handleDisplayObjectTick);
	 * 	function handleDisplayObjectTick(evt) {
	 * 		console.log(evt.delta); // the delta property from the Ticker tick event object
	 * 		console.log(evt.greeting, evt.name); // custom data: "hello world"
	 * 	}
	 * 
	 * @method tick
	 * @param {Object} [props] An object with properties that should be copied to the event object. Should usually be a Ticker event object, or similar object with a delta property.
	 **/
	p.tick = function (props) {
		if (!this.tickEnabled || this.dispatchEvent("tickstart", false, true) === false) {
			return;
		}
		var evtObj = new createjs.Event("tick");
		if (props) {
			for (var n in props) {
				if (props.hasOwnProperty(n)) {
					evtObj[n] = props[n];
				}
			}
		}
		this._tick(evtObj);
		this.dispatchEvent("tickend");
	};

	/**
	 * Default event handler that calls the Stage {{#crossLink "Stage/update"}}{{/crossLink}} method when a {{#crossLink "DisplayObject/tick:event"}}{{/crossLink}}
	 * event is received. This allows you to register a Stage instance as a event listener on {{#crossLink "Ticker"}}{{/crossLink}}
	 * directly, using:
	 *
	 *      Ticker.addEventListener("tick", myStage);
	 *
	 * Note that if you subscribe to ticks using this pattern, then the tick event object will be passed through to
	 * display object tick handlers, instead of <code>delta</code> and <code>paused</code> parameters.
	 * @property handleEvent
	 * @type Function
	 **/
	p.handleEvent = function (evt) {
		if (evt.type == "tick") {
			this.update(evt);
		}
	};

	/**
	 * Clears the target canvas. Useful if {{#crossLink "Stage/autoClear:property"}}{{/crossLink}} is set to `false`.
	 * @method clear
	 **/
	p.clear = function () {
		if (!this.canvas) {
			return;
		}
		var ctx = this.canvas.getContext("2d");
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, this.canvas.width + 1, this.canvas.height + 1);
		this._phase2FirstRender=true;
	};

	/**
	 * Returns a data url that contains a Base64-encoded image of the contents of the stage. The returned data url can
	 * be specified as the src value of an image element.
	 * @method toDataURL
	 * @param {String} [backgroundColor] The background color to be used for the generated image. Any valid CSS color
	 * value is allowed. The default value is a transparent background.
	 * @param {String} [mimeType="image/png"] The MIME type of the image format to be create. The default is "image/png". If an unknown MIME type
	 * is passed in, or if the browser does not support the specified MIME type, the default value will be used.
	 * @return {String} a Base64 encoded image.
	 **/
	p.toDataURL = function (backgroundColor, mimeType) {
		var data, ctx = this.canvas.getContext('2d'),
			w = this.canvas.width,
			h = this.canvas.height;

		if (backgroundColor) {
			data = ctx.getImageData(0, 0, w, h);
			var compositeOperation = ctx.globalCompositeOperation;
			ctx.globalCompositeOperation = "destination-over";

			ctx.fillStyle = backgroundColor;
			ctx.fillRect(0, 0, w, h);
		}

		var dataURL = this.canvas.toDataURL(mimeType || "image/png");

		if (backgroundColor) {
			ctx.putImageData(data, 0, 0);
			ctx.globalCompositeOperation = compositeOperation;
		}

		return dataURL;
	};

	/**
	 * Enables or disables (by passing a frequency of 0) mouse over ({{#crossLink "DisplayObject/mouseover:event"}}{{/crossLink}}
	 * and {{#crossLink "DisplayObject/mouseout:event"}}{{/crossLink}}) and roll over events ({{#crossLink "DisplayObject/rollover:event"}}{{/crossLink}}
	 * and {{#crossLink "DisplayObject/rollout:event"}}{{/crossLink}}) for this stage's display list. These events can
	 * be expensive to generate, so they are disabled by default. The frequency of the events can be controlled
	 * independently of mouse move events via the optional `frequency` parameter.
	 *
	 * <h4>Example</h4>
	 *
	 *      var stage = new createjs.Stage("canvasId");
	 *      stage.enableMouseOver(10); // 10 updates per second
	 *
	 * @method enableMouseOver
	 * @param {Number} [frequency=20] Optional param specifying the maximum number of times per second to broadcast
	 * mouse over/out events. Set to 0 to disable mouse over events completely. Maximum is 50. A lower frequency is less
	 * responsive, but uses less CPU.
	 **/
	p.enableMouseOver = function (frequency) {
		if (this._mouseOverIntervalID) {
			clearInterval(this._mouseOverIntervalID);
			this._mouseOverIntervalID = null;
			if (frequency == 0) {
				this._testMouseOver(true);
			}
		}
		if (frequency == null) {
			frequency = 20;
		} else if (frequency <= 0) {
			return;
		}
		var o = this;
		this._mouseOverIntervalID = setInterval(function () {
			o._testMouseOver();
		}, 1000 / Math.min(50, frequency));
	};

	/**
	 * Enables or disables the event listeners that stage adds to DOM elements (window, document and canvas). It is good
	 * practice to disable events when disposing of a Stage instance, otherwise the stage will continue to receive
	 * events from the page.
	 *
	 * When changing the canvas property you must disable the events on the old canvas, and enable events on the
	 * new canvas or mouse events will not work as expected. For example:
	 *
	 *      myStage.enableDOMEvents(false);
	 *      myStage.canvas = anotherCanvas;
	 *      myStage.enableDOMEvents(true);
	 *
	 * @method enableDOMEvents
	 * @param {Boolean} [enable=true] Indicates whether to enable or disable the events. Default is true.
	 **/
	p.enableDOMEvents = function (enable) {
	
		if (enable == null) {
			enable = true;
		}
		var n, o, ls = this._eventListeners;
		if (!enable && ls) {
			for (n in ls) {
				o = ls[n];
				o.t.removeEventListener(n, o.f, false);
			}
			this._eventListeners = null;
		} else if (enable && !ls && this.canvas) {
			// var t = window.addEventListener ? window : document;
			var t = this.canvas;
			var _this = this;
			ls = this._eventListeners = {};
			ls["mouseup"] = {
				t: t,
				f: function (e) {
					_this._handleMouseUp(e)
				}
			};
			ls["mousemove"] = {
				t: t,
				f: function (e) {
					_this._handleMouseMove(e)
				}
			};
			ls["dblclick"] = {
				t: this.canvas,
				f: function (e) {
					_this._handleDoubleClick(e)
				}
			};
			ls["mousedown"] = {
				t: this.canvas,
				f: function (e) {
					_this._handleMouseDown(e)
				}
			};

			for (n in ls) {
				o = ls[n];
				o.t.addEventListener(n, o.f, false);
			}
		}
	};

	/**
	 * Stage instances cannot be cloned.
	 * @method clone
	 **/
	p.clone = function () {
		throw ("Stage cannot be cloned.");
	};

	/**
	 * Returns a string representation of this object.
	 * @method toString
	 * @return {String} a string representation of the instance.
	 **/
	p.toString = function () {
		return "[Stage (name=" + this.name + ")]";
	};


	// private methods:
	/**
	 * @method _getElementRect
	 * @protected
	 * @param {HTMLElement} e
	 **/
	p._getElementRect = function (e) {
		return {
			left: 0,
			right: this.canvas.width,
			top: 0,
			bottom: this.canvas.height
		};
	};

	/**
	 * @method _getPointerData
	 * @protected
	 * @param {Number} id
	 **/
	p._getPointerData = function (id) {
		var data = this._pointerData[id];
		if (!data) {
			data = this._pointerData[id] = {
				x: 0,
				y: 0
			};
		}
		return data;
	};

	/**
	 * @method _handleMouseMove
	 * @protected
	 * @param {MouseEvent} e
	 **/
	p._handleMouseMove = function (e) {
		if (!e) {
			return;
		}
		this._handlePointerMove(-1, e, e.pageX, e.pageY);
	};

	/**
	 * @method _handlePointerMove
	 * @protected
	 * @param {Number} id
	 * @param {Event} e
	 * @param {Number} pageX
	 * @param {Number} pageY
	 * @param {Stage} owner Indicates that the event has already been captured & handled by the indicated stage.
	 **/
	p._handlePointerMove = function (id, e, pageX, pageY, owner) {
		if (this._prevStage && owner === undefined) {
			return;
		} // redundant listener.
		if (!this.canvas) {
			return;
		}
		var nextStage = this._nextStage,
			o = this._getPointerData(id);

		var inBounds = o.inBounds;
		this._updatePointerPosition(id, e, pageX, pageY);
		if (inBounds || o.inBounds || this.mouseMoveOutside) {
			if (id === -1 && o.inBounds == !inBounds) {
				this._dispatchMouseEvent(this, (inBounds ? "mouseleave" : "mouseenter"), false, id, o, e);
			}

			this._dispatchMouseEvent(this, "stagemousemove", false, id, o, e);
			this._dispatchMouseEvent(o.target, "pressmove", true, id, o, e);
		}

		nextStage && nextStage._handlePointerMove(id, e, pageX, pageY, null);
	};

	/**
	 * @method _updatePointerPosition
	 * @protected
	 * @param {Number} id
	 * @param {Event} e
	 * @param {Number} pageX
	 * @param {Number} pageY
	 **/
	p._updatePointerPosition = function (id, e, pageX, pageY) {
		var rect = this._getElementRect(this.canvas);
		pageX -= rect.left;
		pageY -= rect.top;

		var w = this.canvas.width;
		var h = this.canvas.height;
		// var w = 320;
		// var h = 341;
		pageX /= (rect.right - rect.left) / w;
		pageY /= (rect.bottom - rect.top) / h;

		var o = this._getPointerData(id);
		if (o.inBounds = (pageX >= 0 && pageY >= 0 && pageX <= w - 1 && pageY <= h - 1)) {
			o.x = pageX;
			o.y = pageY;
		} else if (this.mouseMoveOutside) {
			o.x = pageX < 0 ? 0 : (pageX > w - 1 ? w - 1 : pageX);
			o.y = pageY < 0 ? 0 : (pageY > h - 1 ? h - 1 : pageY);
		}

		o.posEvtObj = e;
		o.rawX = pageX;
		o.rawY = pageY;

		if (id === this._primaryPointerID || id === -1) {
			this.mouseX = o.x;
			this.mouseY = o.y;
			this.mouseInBounds = o.inBounds;
		}
	};

	/**
	 * @method _handleMouseUp
	 * @protected
	 * @param {MouseEvent} e
	 **/
	p._handleMouseUp = function (e) {
		this._handlePointerUp(-1, e, false);
	};

	/**
	 * @method _handlePointerUp
	 * @protected
	 * @param {Number} id
	 * @param {Event} e
	 * @param {Boolean} clear
	 * @param {Stage} owner Indicates that the event has already been captured & handled by the indicated stage.
	 **/
	p._handlePointerUp = function (id, e, clear, owner, cancelled) {
		if (!this.canvas || (this._prevStage && owner === undefined)) { return; }
		var nextStage=this._nextStage, o=this._getPointerData(id), target=null, oTarget=o.target;
		try {
			// Cancellation releases the captured target without another hit test.
			if (!cancelled && !owner && (oTarget || nextStage)) { target=this._getObjectsUnderPoint(o.x,o.y,null,true); }
			if (o.down) {
				o.down=false;
				this._dispatchMouseEvent(this,"stagemouseup",false,id,o,e,target);
			}
			if (this.canvas && !cancelled && o.inBounds && target==oTarget) {
				this._dispatchMouseEvent(oTarget,"click",true,id,o,e);
			}
			if (this.canvas) { this._dispatchMouseEvent(oTarget,"pressup",true,id,o,e); }
		} finally {
			if (clear) {
				if (id==this._primaryPointerID) { this._primaryPointerID=null; }
				delete this._pointerData[id];
			} else { o.target=null; }
		}
		if (nextStage && nextStage===this._nextStage) {
			nextStage._handlePointerUp(id,e,clear,owner || target && this,cancelled);
		}
	};

	/**
	 * @method _handleMouseDown
	 * @protected
	 * @param {MouseEvent} e
	 **/
	p._handleMouseDown = function (e) {
		this._handlePointerDown(-1, e, e.pageX, e.pageY);
	};

	/**
	 * @method _handlePointerDown
	 * @protected
	 * @param {Number} id
	 * @param {Event} e
	 * @param {Number} pageX
	 * @param {Number} pageY
	 * @param {Stage} owner Indicates that the event has already been captured & handled by the indicated stage.
	 **/
	p._handlePointerDown = function (id, e, pageX, pageY, owner) {
		if (!this.canvas || this._disposing) { return; }
		// if (this.preventSelection) {
		// 	e.preventDefault();
		// }
		
		if (this._primaryPointerID == null || id === -1) {
			this._primaryPointerID = id;
		} // mouse always takes over.

		if (pageY != null) {
			this._updatePointerPosition(id, e, pageX, pageY);
		}
		var target = null,
			nextStage = this._nextStage,
			o = this._getPointerData(id);
		if (!owner) {
			target = o.target = this._getObjectsUnderPoint(o.x, o.y, null, true);
		}

		if (o.inBounds) {
			o.down=true;
			this._dispatchMouseEvent(this,"stagemousedown",false,id,o,e,target);
		}
		if (!this.canvas || this._pointerData[id]!==o) { return; }
		this._dispatchMouseEvent(target,"mousedown",true,id,o,e);
		if (this.canvas && this._pointerData[id]===o && nextStage && nextStage===this._nextStage) {
			nextStage._handlePointerDown(id,e,pageX,pageY,owner || target && this);
		}
	};

	/**
	 * @method _testMouseOver
	 * @param {Boolean} clear If true, clears the mouseover / rollover (ie. no target)
	 * @param {Stage} owner Indicates that the event has already been captured & handled by the indicated stage.
	 * @param {Stage} eventTarget The stage that the cursor is actively over.
	 * @protected
	 **/
	p._testMouseOver = async function (clear, owner, eventTarget) {
		if (this._prevStage && owner === undefined) {
			return;
		} // redundant listener.

		var nextStage = this._nextStage;
		if (!this._mouseOverIntervalID) {
			// not enabled for mouseover, but should still relay the event.
			nextStage && nextStage._testMouseOver(clear, owner, eventTarget);
			return;
		}
		var o = this._getPointerData(-1);
		// only update if the mouse position has changed. This provides a lot of optimization, but has some trade-offs.
		if (!o || (!clear && this.mouseX == this._mouseOverX && this.mouseY == this._mouseOverY && this.mouseInBounds)) {
			return;
		}

		var e = o.posEvtObj;
		var isEventTarget = eventTarget || e && (e.target == this.canvas);
		var target = null,
			common = -1,
			cursor = "",
			t, i, l;

		if (!owner && (clear || this.mouseInBounds && isEventTarget)) {
			target = await this._getObjectsUnderPoint(this.mouseX, this.mouseY, null, true);
			this._mouseOverX = this.mouseX;
			this._mouseOverY = this.mouseY;
		}

		var oldList = this._mouseOverTarget || [];
		var oldTarget = oldList[oldList.length - 1];
		var list = this._mouseOverTarget = [];

		// generate ancestor list and check for cursor:
		t = target;
		while (t) {
			list.unshift(t);
			if (!cursor) {
				cursor = t.cursor;
			}
			t = t.parent;
		}
		this.canvas.style.cursor = cursor;
		if (!owner && eventTarget) {
			eventTarget.canvas.style.cursor = cursor;
		}

		// find common ancestor:
		for (i = 0, l = list.length; i < l; i++) {
			if (list[i] != oldList[i]) {
				break;
			}
			common = i;
		}

		if (oldTarget != target) {
			this._dispatchMouseEvent(oldTarget, "mouseout", true, -1, o, e, target);
		}

		for (i = oldList.length - 1; i > common; i--) {
			this._dispatchMouseEvent(oldList[i], "rollout", false, -1, o, e, target);
		}

		for (i = list.length - 1; i > common; i--) {
			this._dispatchMouseEvent(list[i], "rollover", false, -1, o, e, oldTarget);
		}

		if (oldTarget != target) {
			this._dispatchMouseEvent(target, "mouseover", true, -1, o, e, oldTarget);
		}

		nextStage && nextStage._testMouseOver(clear, owner || target && this, eventTarget || isEventTarget && this);
	};

	/**
	 * @method _handleDoubleClick
	 * @protected
	 * @param {MouseEvent} e
	 * @param {Stage} owner Indicates that the event has already been captured & handled by the indicated stage.
	 **/
	p._handleDoubleClick = async function (e, owner) {
		var target = null,
			nextStage = this._nextStage,
			o = this._getPointerData(-1);
		if (!owner) {
			target = await this._getObjectsUnderPoint(o.x, o.y, null, true);
			this._dispatchMouseEvent(target, "dblclick", true, -1, o, e);
		}
		nextStage && nextStage._handleDoubleClick(e, owner || target && this);
	};

	/**
	 * @method _dispatchMouseEvent
	 * @protected
	 * @param {DisplayObject} target
	 * @param {String} type
	 * @param {Boolean} bubbles
	 * @param {Number} pointerId
	 * @param {Object} o
	 * @param {MouseEvent} [nativeEvent]
	 * @param {DisplayObject} [relatedTarget]
	 **/
	p._dispatchMouseEvent = function (target, type, bubbles, pointerId, o, nativeEvent, relatedTarget) {
		// TODO: might be worth either reusing MouseEvent instances, or adding a willTrigger method to avoid GC.
		if (!target || (!bubbles && !target.hasEventListener(type))) {
			return;
		}
		/*
		// TODO: account for stage transformations?
		this._mtx = this.getConcatenatedMatrix(this._mtx).invert();
		var pt = this._mtx.transformPoint(o.x, o.y);
		var evt = new createjs.MouseEvent(type, bubbles, false, pt.x, pt.y, nativeEvent, pointerId, pointerId==this._primaryPointerID || pointerId==-1, o.rawX, o.rawY);
		*/
		var evt = new createjs.MouseEvent(type, bubbles, false, o.x, o.y, nativeEvent, pointerId, pointerId === this._primaryPointerID || pointerId === -1, o.rawX, o.rawY, relatedTarget);
		target.dispatchEvent(evt);
	};


	createjs.Stage = createjs.promote(Stage, "Container");
}());
