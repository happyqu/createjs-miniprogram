const assert = require("node:assert/strict");
const createjs = require("../dist/index.js");

function imageData(width, height, values) {
  return { width, height, data: new Uint8ClampedArray(values) };
}

let pixels = imageData(2, 1, [10, 20, 30, 40, 200, 150, 100, 50]);
assert.equal(new createjs.ColorFilter(.5, 2, 1, 1, 5, -5, 10, 20)._applyFilter(pixels), true);
assert.deepEqual([...pixels.data], [10, 35, 40, 60, 105, 255, 110, 70]);

const matrix = [
  1, 0, 0, 0, 10,
  0, 1, 0, 0, 20,
  0, 0, 1, 0, 30,
  0, 0, 0, .5, 40,
];
pixels = imageData(2, 1, [10, 20, 30, 40, 200, 150, 100, 50]);
assert.equal(new createjs.ColorMatrixFilter(matrix)._applyFilter(pixels), true);
assert.deepEqual([...pixels.data], [20, 40, 60, 60, 210, 170, 130, 65]);

pixels = imageData(3, 3, [
  255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 255, 0, 255, 0, 0, 0, 0,
  0, 0, 255, 128, 0, 0, 0, 0, 255, 255, 255, 255,
]);
assert.equal(new createjs.BlurFilter(2, 2, 1)._applyFilter(pixels), true);
assert.deepEqual([...pixels.data], [
  204, 51, 0, 141, 168, 84, 0, 85, 0, 255, 0, 28,
  126, 63, 126, 113, 144, 144, 144, 99, 168, 255, 168, 85,
  0, 84, 255, 85, 126, 192, 255, 113, 204, 255, 204, 141,
]);

const alphaMap = {
  width: 1,
  height: 1,
  getContext() {
    return { getImageData: () => imageData(1, 1, [90, 0, 0, 77]) };
  },
};
pixels = imageData(2, 1, [1, 2, 3, 4, 5, 6, 7, 8]);
assert.equal(new createjs.AlphaMapFilter(alphaMap)._applyFilter(pixels), true);
assert.deepEqual([...pixels.data], [1, 2, 3, 90, 5, 6, 7, 90]);

const mask = { width: 2, height: 1 };
const calls = [];
const context = {
  canvas: { width: 2, height: 1 },
  save: () => calls.push("save"),
  drawImage: (...args) => calls.push(["drawImage", ...args]),
  restore: () => calls.push("restore"),
};
assert.equal(new createjs.AlphaMaskFilter(mask).applyFilter(context, 0, 0, 2, 1), true);
assert.equal(context.globalCompositeOperation, "destination-in");
assert.deepEqual(calls, ["save", ["drawImage", mask, 0, 0, 2, 1, 0, 0, 2, 1], "restore"]);

// Exact original lookup tables, including integer shift precision.
assert.deepEqual(createjs.BlurFilter.MUL_TABLE, [1, 171, 205, 293, 57, 373, 79, 137, 241, 27, 391, 357, 41, 19, 283, 265, 497, 469, 443, 421, 25, 191, 365, 349, 335, 161, 155, 149, 9, 278, 269, 261, 505, 245, 475, 231, 449, 437, 213, 415, 405, 395, 193, 377, 369, 361, 353, 345, 169, 331, 325, 319, 313, 307, 301, 37, 145, 285, 281, 69, 271, 267, 263, 259, 509, 501, 493, 243, 479, 118, 465, 459, 113, 446, 55, 435, 429, 423, 209, 413, 51, 403, 199, 393, 97, 3, 379, 375, 371, 367, 363, 359, 355, 351, 347, 43, 85, 337, 333, 165, 327, 323, 5, 317, 157, 311, 77, 305, 303, 75, 297, 294, 73, 289, 287, 71, 141, 279, 277, 275, 68, 135, 67, 133, 33, 262, 260, 129, 511, 507, 503, 499, 495, 491, 61, 121, 481, 477, 237, 235, 467, 232, 115, 457, 227, 451, 7, 445, 221, 439, 218, 433, 215, 427, 425, 211, 419, 417, 207, 411, 409, 203, 202, 401, 399, 396, 197, 49, 389, 387, 385, 383, 95, 189, 47, 187, 93, 185, 23, 183, 91, 181, 45, 179, 89, 177, 11, 175, 87, 173, 345, 343, 341, 339, 337, 21, 167, 83, 331, 329, 327, 163, 81, 323, 321, 319, 159, 79, 315, 313, 39, 155, 309, 307, 153, 305, 303, 151, 75, 299, 149, 37, 295, 147, 73, 291, 145, 289, 287, 143, 285, 71, 141, 281, 35, 279, 139, 69, 275, 137, 273, 17, 271, 135, 269, 267, 133, 265, 33, 263, 131, 261, 130, 259, 129, 257, 1]);
assert.deepEqual(createjs.BlurFilter.SHG_TABLE, [0, 9, 10, 11, 9, 12, 10, 11, 12, 9, 13, 13, 10, 9, 13, 13, 14, 14, 14, 14, 10, 13, 14, 14, 14, 13, 13, 13, 9, 14, 14, 14, 15, 14, 15, 14, 15, 15, 14, 15, 15, 15, 14, 15, 15, 15, 15, 15, 14, 15, 15, 15, 15, 15, 15, 12, 14, 15, 15, 13, 15, 15, 15, 15, 16, 16, 16, 15, 16, 14, 16, 16, 14, 16, 13, 16, 16, 16, 15, 16, 13, 16, 15, 16, 14, 9, 16, 16, 16, 16, 16, 16, 16, 16, 16, 13, 14, 16, 16, 15, 16, 16, 10, 16, 15, 16, 14, 16, 16, 14, 16, 16, 14, 16, 16, 14, 15, 16, 16, 16, 14, 15, 14, 15, 13, 16, 16, 15, 17, 17, 17, 17, 17, 17, 14, 15, 17, 17, 16, 16, 17, 16, 15, 17, 16, 17, 11, 17, 16, 17, 16, 17, 16, 17, 17, 16, 17, 17, 16, 17, 17, 16, 16, 17, 17, 17, 16, 14, 17, 17, 17, 17, 15, 16, 14, 16, 15, 16, 13, 16, 15, 16, 14, 16, 15, 16, 12, 16, 15, 16, 17, 17, 17, 17, 17, 13, 16, 15, 17, 17, 17, 16, 15, 17, 17, 17, 16, 15, 17, 17, 14, 16, 17, 17, 16, 17, 17, 16, 15, 17, 16, 14, 17, 16, 15, 17, 16, 17, 17, 16, 17, 15, 16, 17, 14, 17, 16, 15, 17, 16, 17, 13, 17, 16, 17, 17, 16, 17, 14, 17, 16, 17, 16, 17, 16, 17, 9]);
const cm = new createjs.ColorMatrix();
assert.equal(cm.toString(), "[ColorMatrix] {\n" +
  "    1.0000, 0.0000, 0.0000, 0.0000, 0,\n" +
  "    0.0000, 1.0000, 0.0000, 0.0000, 0,\n" +
  "    0.0000, 0.0000, 1.0000, 0.0000, 0,\n" +
  "    0.0000, 0.0000, 0.0000, 1.0000, 0,\n" +
  "    0, 0, 0, 0, 1\n}");
for (let i = 0; i < 25; i++) cm[i] = (i - 12) / 3;
const rows = [];
for (let i = 0; i < 5; i++) {
  const row = [];
  for (let j = 0; j < 5; j++) row.push(i === 4 || j === 4 ? cm[i*5+j] | 0 : cm[i*5+j].toFixed(4));
  rows.push("    " + row.join(", "));
}
assert.equal(cm.toString(), "[ColorMatrix] {\n" + rows.join(",\n") + "\n}");
console.log("Canvas2D filter pixel regression tests passed");
