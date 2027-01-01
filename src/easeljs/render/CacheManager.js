import createjs from "../../createjs/createjs";

(function() {
	"use strict";

	function CacheManager() {
		this.staticFrames=60;
		this.movieClipStaticFrames=2;
		this.maxCachePixels=2048*2048;
		this.maxCacheDimension=4096;
		this.maxTotalCachePixels=2048*4096;
		this.maxCreatesPerFrame=4;
		this.totalCachePixels=0;
		this._caches={};
		this.cacheObjectCount=0;
		this._matrix=new createjs.Matrix2D();
	}
	var p=CacheManager.prototype;

	p.update=function(list,changed,prepared) {
		var i,o;
		// There is nothing to sweep in scenes without automatic caches.
		if (this.cacheObjectCount) {
			var seen={};
			for (i=0; i<list.length; i++) { seen[list[i].id]=true; }
			for (var id in this._caches) {
				var entry=this._caches[id];
				if (!seen[id] || entry.object.bitmapCache!==entry.cache) { this.release(entry.object); }
			}
		}
		for (i=0; i<list.length; i++) {
			o=list[i];
			if (o._autoCache && (!o.bitmapCache || o.bitmapCache._autoManager !== this)) { o._releaseAutoCache(); }
			if (o._autoCache && (!this._safeContext(o) || !this._pixelAligned(o,prepared) ||
				Math.abs(this._getScale(o,prepared)-o.bitmapCache.scale)>0.000001)) {
				this.release(o); o._staticFrames=0;
			}
			if (changed[o.id]) {
				if (changed[o.id] >= 2) { this.release(o); o._staticFrames=0; }
				for (var parent=o.parent; parent; parent=parent.parent) { this.release(parent); parent._staticFrames=0; }
			} else { o._staticFrames=(o._staticFrames || 0)+1; }
		}
		// Prefer eligible parents; bound offscreen allocation attempts per update.
		var attempts=0;
		for (i=0; i<list.length && attempts<this.maxCreatesPerFrame &&
			this.totalCachePixels<this.maxTotalCachePixels; i++) {
			o=list[i];
			if (!o._autoCache && this._eligible(o,prepared)) {
				attempts++;
				this.create(o,prepared);
			}
		}
	};

	p._eligible=function(o,prepared) {
		if (this.maxTotalCachePixels <= 0 || !o.visible || o.alpha !== 1 || o.bitmapCache || o.mask || o.filters || o.compositeOperation || o.shadow || o.tweenjs_count) { return false; }
		var isContainer=createjs.Container && o instanceof createjs.Container;
		// Bitmaps, Sprites and other ineligible leaves never need an ancestor walk.
		if (!isContainer && !(createjs.Shape && o instanceof createjs.Shape) && !(createjs.Text && o instanceof createjs.Text)) { return false; }
		var isMovieClip=createjs.MovieClip && o instanceof createjs.MovieClip;
		if (isMovieClip && !o.paused) { return false; }
		var threshold=isMovieClip ? this.movieClipStaticFrames : this.staticFrames;
		if ((o._staticFrames || 0) < threshold) { return false; }
		if (!o._isPhase2Trackable() || !this._safeContext(o) || !this._pixelAligned(o,prepared)) { return false; }
		if (o._hasMouseEventListener && o._hasMouseEventListener()) { return false; }
		for (var ancestor=o.parent; ancestor; ancestor=ancestor.parent) { if (ancestor._autoCache || ancestor.cacheCanvas) { return false; } }
		if (isContainer) {
			if (!o.children.length || o === o.stage) { return false; }
			if (!this._safeSubtree(o)) { return false; }
		}
		var bounds=o.getBounds && o.getBounds(), scale=this._getScale(o,prepared);
		var padding=o._getPhase2BoundsPadding ? o._getPhase2BoundsPadding() : 1;
		var width=bounds ? Math.ceil((bounds.width+padding*2)*scale) : 0;
		var height=bounds ? Math.ceil((bounds.height+padding*2)*scale) : 0;
		var pixels=width*height;
		return !!(bounds && Number.isInteger((bounds.x-padding)*scale) &&
			Number.isInteger((bounds.y-padding)*scale) &&
			bounds.width > 0 && bounds.height > 0 && width <= this.maxCacheDimension &&
			height <= this.maxCacheDimension && pixels <= this.maxCachePixels &&
			this.totalCachePixels+pixels <= this.maxTotalCachePixels);
	};

	// Flattening multiple draw operations into a bitmap changes the meaning of
	// inherited alpha and compositing (including overlapping child pixels).
	// This applies to Shape/Text commands too, not only Containers.
	p._safeContext=function(o) {
		for (var node=o; node; node=node.parent) {
			if (!node.visible || node.alpha !== 1 || node.shadow || node.mask || node.compositeOperation || node.filters ||
				node.snapToPixelEnabled || node.updateContext!==createjs.DisplayObject.prototype.updateContext ||
				(node!==o && node.cacheCanvas)) { return false; }
		}
		return true;
	};

	p._safeSubtree=function(container) {
		for (var i=0; i<container.children.length; i++) {
			var child=container.children[i];
			if (!child.visible || child.alpha <= 0) { continue; }
			if (!child._isPhase2Trackable() || !child.getBounds() || child.tweenjs_count ||
				(createjs.MovieClip && child instanceof createjs.MovieClip && !child.paused)) { return false; }
			if (child.children && !this._safeSubtree(child)) { return false; }
		}
		return true;
	};

	// Do not resample a flattened surface under a rotated, skewed or
	// subpixel world transform. Integer uniform device scales remain cacheable.
	p._pixelAligned=function(o,prepared) {
		var m=prepared ? o._phase2Matrix : o.getConcatenatedMatrix(this._matrix);
		return m.a===m.d && m.a>=1 && Number.isInteger(m.a) &&
			m.b===0 && m.c===0 && Number.isInteger(m.tx) && Number.isInteger(m.ty);
	};

	p._getScale=function(o,prepared) {
		// Reuse the concatenated transform prepared by Stage for this frame.
		var matrix=prepared ? o._phase2Matrix : o.getConcatenatedMatrix(this._matrix);
		// Largest singular value of the 2x2 transform, which also handles skew
		// without under-sampling the generated bitmap.
		var sum=matrix.a*matrix.a+matrix.b*matrix.b+matrix.c*matrix.c+matrix.d*matrix.d;
		var determinant=matrix.a*matrix.d-matrix.b*matrix.c;
		var discriminant=Math.max(0,sum*sum-4*determinant*determinant);
		var scale=Math.sqrt((sum+Math.sqrt(discriminant))/2);
		// Cache at the final device-pixel density. _eligible() rejects surfaces
		// that would exceed maxCachePixels instead of lowering quality.
		return Math.max(1,scale);
	};

	p.create=function(o,prepared) {
		var bounds=o.getBounds();
		if (!bounds) { return false; }
		var scale=this._getScale(o,prepared);
		var padding=o._getPhase2BoundsPadding ? o._getPhase2BoundsPadding() : 1;
		var pixels=Math.ceil((bounds.width+padding*2)*scale)*Math.ceil((bounds.height+padding*2)*scale);
		if (this.totalCachePixels+pixels > this.maxTotalCachePixels) { return false; }
		// Rasterize live children, not their intermediate automatic caches.
		if (o.children) { this._releaseDescendants(o); }
		var cache=o.bitmapCache=new createjs.BitmapCache();
		cache._autoGenerated=true;
		cache._autoManager=this;
		try {
			cache.define(o,bounds.x-padding,bounds.y-padding,bounds.width+padding*2,bounds.height+padding*2,scale);
		} catch (error) {
			// An optional cache must not prevent the normal Canvas2D render path
			// (for example when the device cannot allocate another surface).
			if (cache.target) { cache.release(); }
			o.bitmapCache=undefined;
			o._staticFrames=0;
			return false;
		}
		o._autoCache=true;
		this._caches[o.id]={object:o,cache:cache,pixels:pixels};
		this.totalCachePixels+=pixels; this.cacheObjectCount++;
		return true;
	};

	p._releaseDescendants=function(container) {
		for (var i=0; i<container.children.length; i++) {
			var child=container.children[i];
			this.release(child);
			if (child.children) { this._releaseDescendants(child); }
		}
	};

	p.release=function(o) {
		var entry=o && this._caches[o.id];
		if (entry) { this.totalCachePixels-=entry.pixels; this.cacheObjectCount--; delete this._caches[o.id]; }
		if (!o || !o._autoCache) { return; }
		if (o.bitmapCache && o.bitmapCache._autoManager !== this) { return; }
		if (o.bitmapCache && o.bitmapCache._autoGenerated) { o.bitmapCache.release(); o.bitmapCache=undefined; }
		o._autoCache=false;
	};

	p.clear=function() {
		for (var id in this._caches) { this.release(this._caches[id].object); }
		this.totalCachePixels=this.cacheObjectCount=0;
	};

	createjs.CacheManager=CacheManager;
}());
