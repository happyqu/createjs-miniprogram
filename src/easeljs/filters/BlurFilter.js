/*
 * BlurFilter
 * Visit http://createjs.com/ for documentation, updates and examples.
 *
 * Copyright (c) 2010 gskinner.com, inc.
 * 
 * BoxBlur Algorithm by Mario Klingemann, quasimondo.com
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

(function () {
	"use strict";


	// constructor:
	/**
	 * Applies a box blur to DisplayObjects in context 2D and a Gaussian blur in webgl. Note that this filter is fairly
	 * intensive, particularly if the quality is set higher than 1.
	 *
	 * <h4>Example</h4>
	 * This example creates a red circle, and then applies a 5 pixel blur to it. It uses the {{#crossLink "Filter/getBounds"}}{{/crossLink}}
	 * method to account for the spread that the blur causes.
	 *
	 *      var shape = new createjs.Shape().set({x:100,y:100});
	 *      shape.graphics.beginFill("#ff0000").drawCircle(0,0,50);
	 *
	 *      var blurFilter = new createjs.BlurFilter(5, 5, 1);
	 *      shape.filters = [blurFilter];
	 *      var bounds = blurFilter.getBounds();
	 *
	 *      shape.cache(-50+bounds.x, -50+bounds.y, 100+bounds.width, 100+bounds.height);
	 *
	 * See {{#crossLink "Filter"}}{{/crossLink}} for an more information on applying filters.
	 * @class BlurFilter
	 * @extends Filter
	 * @constructor
	 * @param {Number} [blurX=0] The horizontal blur radius in pixels.
	 * @param {Number} [blurY=0] The vertical blur radius in pixels.
	 * @param {Number} [quality=1] The number of blur iterations.
	 **/
	function BlurFilter(blurX, blurY, quality) {
		this.Filter_constructor();

		// public properties:
		/**
		 * Horizontal blur radius in pixels
		 * @property blurX
		 * @default 0
		 * @type Number
		 **/
		this._blurX = blurX;

		/**
		 * Vertical blur radius in pixels
		 * @property blurY
		 * @default 0
		 * @type Number
		 **/
		this._blurY = blurY;

		/**
		 * Number of blur iterations. For example, a value of 1 will produce a rough blur. A value of 2 will produce a
		 * smoother blur, but take twice as long to run.
		 * @property quality
		 * @default 1
		 * @type Number
		 **/
		this._quality;

		// update the filter using the setters
		if (isNaN(quality) || quality < 1) {
			quality = 1;
		}
		this.setQuality(quality | 0);
	}
	var p = createjs.extend(BlurFilter, createjs.Filter);

	// TODO: deprecated
	// p.initialize = function() {}; // searchable for devs wondering where it is. REMOVED. See docs for details.

	p.getBlurX = function () {
		return this._blurX;
	};
	p.getBlurY = function () {
		return this._blurY;
	};
	p.setBlurX = function (value) {
		if (isNaN(value) || value < 0) {
			value = 0;
		}
		this._blurX = value;
	};
	p.setBlurY = function (value) {
		if (isNaN(value) || value < 0) {
			value = 0;
		}
		this._blurY = value;
	};
	p.getQuality = function () {
		return this._quality;
	};
	p.setQuality = function (value) {
		if (isNaN(value) || value < 0) {
			value = 0;
		}
		this._quality = value | 0;
	};
	try {
		Object.defineProperties(p, {
			blurX: {
				get: p.getBlurX,
				set: p.setBlurX
			},
			blurY: {
				get: p.getBlurY,
				set: p.setBlurY
			},
			quality: {
				get: p.getQuality,
				set: p.setQuality
			}
		});
	} catch (e) {
		console.log(e);
	}

	// Original integer blur tables, encoded losslessly to reduce the bundle.
	// Each three-character base36 value contains multiplier * 32 + shift.
	// Both tables remain ordinary mutable arrays.
	var packed =
		"00w48952i78r1ex97w1yi3e35yk0o99nx8tp10q0h56zx6jxca6blaay6aem0mi4q590u8mm8a63zh3u53ot0896vi" +
		"6ni6gechb626bqn5pqb3jasv59qa9ba0f9rj4ry9bj94f8xb8q78j346m86n81b7vz7qn7lb7fz0x83la71r6y71pp" +
		"6pb6lr6i76enckwcdsc6o60fbu82xabhsbcg2sub0w1d9ar4alsagg567a7k19p9yo4xb9ps2em02x9dc99s96892o" +
		"8z48vk8s08og8kw12l23y8c088g4338347zk04q7u83vz7ow1wu7jk7hs1v27cg79s1ta75c73k1ri3hr6wg6uo6sw" +
		"1ou3cf1ny3an0tp6hc6fk373cmpcj5cflcc1c8hc4x1im2zzbw1bsh5v45tcbjl5qo2unbap5m8b5d06jb015gwaup" +
		"5e8apd5bkak1ai9580acxab554ga5ta4150w5009wx9v59sh4vk17y9m99kh9ip9gx2cv4og1664mo2b34kw0kt4j4" +
		"29b4hc14e4fk27j4ds0a44c025r4a88j58hd8fl8dt8c10j144w22786p84x83541c20f7zl7xt7w13xs1yn7sh7qp" +
		"0z23u87n57ld3sg7jl7ht3qo1v37e93ow0xa7ap3n41tb7753lc75d73l3jk71t1rj3hs6y90vi6wh3g01pr6sx3e8" +
		"6r50fh6pd3cg6nl6lt3ao6k10tq6i938w6gh3806ep3746cx015";
	BlurFilter.MUL_TABLE = [];
	BlurFilter.SHG_TABLE = [];
	for (var i = 0; i < packed.length; i += 3) {
		var value = parseInt(packed.slice(i, i + 3), 36);
		BlurFilter.MUL_TABLE.push(value >>> 5);
		BlurFilter.SHG_TABLE.push(value & 31);
	}

	// public methods:
	// Docced in superclass
	p.getBounds = function (rect) {
		var x = this.blurX | 0,
			y = this.blurY | 0;
		if (x <= 0 && y <= 0) {
			return rect;
		}
		var q = Math.pow(this.quality, 0.2);
		return (rect || new createjs.Rectangle()).pad(y * q + 1, x * q + 1, y * q + 1, x * q + 1);
	};

	// Docced in superclass
	p.clone = function () {
		return new BlurFilter(this.blurX, this.blurY, this.quality);
	};

	// Docced in superclass
	p.toString = function () {
		return "[BlurFilter]";
	};


	// private methods:

	// Docced in superclass
	p._applyFilter = function (imageData) {
		var radiusX = this._blurX >> 1;
		if (isNaN(radiusX) || radiusX < 0) return false;
		var radiusY = this._blurY >> 1;
		if (isNaN(radiusY) || radiusY < 0) return false;
		if (radiusX == 0 && radiusY == 0) return false;

		var iterations = this.quality;
		if (isNaN(iterations) || iterations < 1) iterations = 1;
		iterations |= 0;
		if (iterations > 3) iterations = 3;
		if (iterations < 1) iterations = 1;

		var px = imageData.data;
		var x = 0,
			y = 0,
			i = 0,
			p = 0,
			yp = 0,
			yi = 0,
			yw = 0,
			r = 0,
			g = 0,
			b = 0,
			a = 0,
			pr = 0,
			pg = 0,
			pb = 0,
			pa = 0;

		var divx = (radiusX + radiusX + 1) | 0;
		var divy = (radiusY + radiusY + 1) | 0;
		var w = imageData.width | 0;
		var h = imageData.height | 0;

		var w1 = (w - 1) | 0;
		var h1 = (h - 1) | 0;
		var rxp1 = (radiusX + 1) | 0;
		var ryp1 = (radiusY + 1) | 0;

		var ssx = {
			r: 0,
			b: 0,
			g: 0,
			a: 0
		};
		var sx = ssx;
		for (i = 1; i < divx; i++) {
			sx = sx.n = {
				r: 0,
				b: 0,
				g: 0,
				a: 0
			};
		}
		sx.n = ssx;

		var ssy = {
			r: 0,
			b: 0,
			g: 0,
			a: 0
		};
		var sy = ssy;
		for (i = 1; i < divy; i++) {
			sy = sy.n = {
				r: 0,
				b: 0,
				g: 0,
				a: 0
			};
		}
		sy.n = ssy;

		var si = null;


		var mtx = BlurFilter.MUL_TABLE[radiusX] | 0;
		var stx = BlurFilter.SHG_TABLE[radiusX] | 0;
		var mty = BlurFilter.MUL_TABLE[radiusY] | 0;
		var sty = BlurFilter.SHG_TABLE[radiusY] | 0;

		while (iterations-- > 0) {

			yw = yi = 0;
			var ms = mtx;
			var ss = stx;
			for (y = h; --y > -1;) {
				r = rxp1 * (pr = px[(yi) | 0]);
				g = rxp1 * (pg = px[(yi + 1) | 0]);
				b = rxp1 * (pb = px[(yi + 2) | 0]);
				a = rxp1 * (pa = px[(yi + 3) | 0]);

				sx = ssx;

				for (i = rxp1; --i > -1;) {
					sx.r = pr;
					sx.g = pg;
					sx.b = pb;
					sx.a = pa;
					sx = sx.n;
				}

				for (i = 1; i < rxp1; i++) {
					p = (yi + ((w1 < i ? w1 : i) << 2)) | 0;
					r += (sx.r = px[p]);
					g += (sx.g = px[p + 1]);
					b += (sx.b = px[p + 2]);
					a += (sx.a = px[p + 3]);

					sx = sx.n;
				}

				si = ssx;
				for (x = 0; x < w; x++) {
					px[yi++] = (r * ms) >>> ss;
					px[yi++] = (g * ms) >>> ss;
					px[yi++] = (b * ms) >>> ss;
					px[yi++] = (a * ms) >>> ss;

					p = ((yw + ((p = x + radiusX + 1) < w1 ? p : w1)) << 2);

					r -= si.r - (si.r = px[p]);
					g -= si.g - (si.g = px[p + 1]);
					b -= si.b - (si.b = px[p + 2]);
					a -= si.a - (si.a = px[p + 3]);

					si = si.n;

				}
				yw += w;
			}

			ms = mty;
			ss = sty;
			for (x = 0; x < w; x++) {
				yi = (x << 2) | 0;

				r = (ryp1 * (pr = px[yi])) | 0;
				g = (ryp1 * (pg = px[(yi + 1) | 0])) | 0;
				b = (ryp1 * (pb = px[(yi + 2) | 0])) | 0;
				a = (ryp1 * (pa = px[(yi + 3) | 0])) | 0;

				sy = ssy;
				for (i = 0; i < ryp1; i++) {
					sy.r = pr;
					sy.g = pg;
					sy.b = pb;
					sy.a = pa;
					sy = sy.n;
				}

				yp = w;

				for (i = 1; i <= radiusY; i++) {
					yi = (yp + x) << 2;

					r += (sy.r = px[yi]);
					g += (sy.g = px[yi + 1]);
					b += (sy.b = px[yi + 2]);
					a += (sy.a = px[yi + 3]);

					sy = sy.n;

					if (i < h1) {
						yp += w;
					}
				}

				yi = x;
				si = ssy;
				if (iterations > 0) {
					for (y = 0; y < h; y++) {
						p = yi << 2;
						px[p + 3] = pa = (a * ms) >>> ss;
						if (pa > 0) {
							px[p] = ((r * ms) >>> ss);
							px[p + 1] = ((g * ms) >>> ss);
							px[p + 2] = ((b * ms) >>> ss);
						} else {
							px[p] = px[p + 1] = px[p + 2] = 0
						}

						p = (x + (((p = y + ryp1) < h1 ? p : h1) * w)) << 2;

						r -= si.r - (si.r = px[p]);
						g -= si.g - (si.g = px[p + 1]);
						b -= si.b - (si.b = px[p + 2]);
						a -= si.a - (si.a = px[p + 3]);

						si = si.n;

						yi += w;
					}
				} else {
					for (y = 0; y < h; y++) {
						p = yi << 2;
						px[p + 3] = pa = (a * ms) >>> ss;
						if (pa > 0) {
							pa = 255 / pa;
							px[p] = ((r * ms) >>> ss) * pa;
							px[p + 1] = ((g * ms) >>> ss) * pa;
							px[p + 2] = ((b * ms) >>> ss) * pa;
						} else {
							px[p] = px[p + 1] = px[p + 2] = 0
						}

						p = (x + (((p = y + ryp1) < h1 ? p : h1) * w)) << 2;

						r -= si.r - (si.r = px[p]);
						g -= si.g - (si.g = px[p + 1]);
						b -= si.b - (si.b = px[p + 2]);
						a -= si.a - (si.a = px[p + 3]);

						si = si.n;

						yi += w;
					}
				}
			}

		}
		return true;
	};

	createjs.BlurFilter = createjs.promote(BlurFilter, "Filter");
}());
