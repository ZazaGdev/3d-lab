// A local copy of three's pixelation pass (three/addons/tsl/display/PixelationPassNode.js,
// r187) with one change: the depth edge compares linear view distance relative to the
// distance itself, not raw depth-buffer values. Raw depth differences shrink with the square
// of the distance, so a prop 30 cm in front of a wall 6 m away gave no edge at all; now any
// neighbour more than about 4% further away marks a dark outline at every distance.
import { NearestFilter, PassNode } from 'three/webgpu';
import { nodeObject, Fn, float, uv, vec2, vec3, clamp, floor, dot, smoothstep, If, sign, step, mrt, output, normalView, property, vec4, textureSize, perspectiveDepthToViewZ } from 'three/tsl';

// How much further a neighbour must be (as a share of this pixel's distance) to draw an edge.
const EDGE_FROM = 0.035;
const EDGE_TO = 0.045;

class GaragePixelationNode extends PassNode {
  static get type() {
    return 'GaragePixelationNode';
  }

  constructor(scene, camera, pixelSize = 6, normalEdgeStrength = 0.3, depthEdgeStrength = 0.4) {
    super(PassNode.COLOR, scene, camera, { minFilter: NearestFilter, magFilter: NearestFilter });
    this.pixelSize = pixelSize;
    this.normalEdgeStrength = nodeObject(normalEdgeStrength);
    this.depthEdgeStrength = nodeObject(depthEdgeStrength);
    this.isPixelationPassNode = true;
    this._mrt = mrt({ output, normal: normalView });
  }

  setSize(width, height) {
    super.setSize(Math.floor(width / this.pixelSize), Math.floor(height / this.pixelSize));
  }

  setup() {
    const textureNode = this.getTextureNode('output');
    const depthNode = this.getTextureNode('depth');
    const normalNode = this.getTextureNode('normal');

    const uvNodeTexture = textureNode.uvNode || uv();
    const uvNodeDepth = depthNode.uvNode || uv();
    const uvNodeNormal = normalNode.uvNode || uv();

    const sampleTexture = () => textureNode.sample(uvNodeTexture);
    const sampleDepth = (at) => depthNode.sample(at).r;
    const sampleNormal = (at) => normalNode.sample(at).rgb.normalize();
    // Distance from the eye along the view axis, in metres.
    const viewDistance = (d) => perspectiveDepthToViewZ(d, this._cameraNear, this._cameraFar).negate();

    // The changed part: relative distance steps instead of raw depth steps.
    const depthEdgeIndicator = (depth, depthE, depthW, depthN, depthS) => {
      const here = viewDistance(depth).toConst();
      const diff = property('float', 'diff');
      for (const n of [depthE, depthW, depthN, depthS]) diff.addAssign(clamp(viewDistance(n).sub(here).div(here)));
      return floor(smoothstep(EDGE_FROM, EDGE_TO, diff).mul(2)).div(2);
    };

    const neighborNormalEdgeIndicator = (x, y, neighborDepth, depth, normal, invSize) => {
      const depthDiff = neighborDepth.sub(depth).toConst();
      const neighborNormal = sampleNormal(uvNodeNormal.add(vec2(x, y).mul(invSize))).toConst();
      // Edge pixels yield to faces whose normals are closer to the bias normal.
      const normalEdgeBias = vec3(1, 1, 1);
      const normalDiff = dot(normal.sub(neighborNormal), normalEdgeBias).toConst();
      const normalIndicator = clamp(smoothstep(-0.01, 0.01, normalDiff), 0.0, 1.0).toConst();
      // Only the shallower pixel draws the normal edge.
      const depthIndicator = clamp(sign(depthDiff.mul(0.25).add(0.0025)), 0.0, 1.0).toConst();
      return float(1.0).sub(dot(normal, neighborNormal)).mul(depthIndicator).mul(normalIndicator);
    };

    const normalEdgeIndicator = (depth, normal, depthE, depthW, depthN, depthS, invSize) => {
      const indicator = property('float', 'indicator');
      indicator.addAssign(neighborNormalEdgeIndicator(0, -1, depthS, depth, normal, invSize));
      indicator.addAssign(neighborNormalEdgeIndicator(0, 1, depthN, depth, normal, invSize));
      indicator.addAssign(neighborNormalEdgeIndicator(-1, 0, depthW, depth, normal, invSize));
      indicator.addAssign(neighborNormalEdgeIndicator(1, 0, depthE, depth, normal, invSize));
      return step(0.1, indicator);
    };

    const pixelation = Fn(() => {
      const texel = sampleTexture();
      const depth = property('float', 'depth');
      const normal = property('vec3', 'normal');
      const depthE = float().toVar();
      const depthW = float().toVar();
      const depthN = float().toVar();
      const depthS = float().toVar();
      const invSize = vec2(1).div(textureSize(textureNode)).toConst();

      If(this.depthEdgeStrength.greaterThan(0.0).or(this.normalEdgeStrength.greaterThan(0.0)), () => {
        depth.assign(sampleDepth(uvNodeDepth));
        normal.assign(sampleNormal(uvNodeNormal));
        depthE.assign(sampleDepth(uvNodeDepth.add(vec2(1, 0).mul(invSize))));
        depthW.assign(sampleDepth(uvNodeDepth.add(vec2(-1, 0).mul(invSize))));
        depthN.assign(sampleDepth(uvNodeDepth.add(vec2(0, 1).mul(invSize))));
        depthS.assign(sampleDepth(uvNodeDepth.add(vec2(0, -1).mul(invSize))));
      });

      const dei = property('float', 'dei');
      If(this.depthEdgeStrength.greaterThan(0.0), () => {
        dei.assign(depthEdgeIndicator(depth, depthE, depthW, depthN, depthS));
      });

      const nei = property('float', 'nei');
      If(this.normalEdgeStrength.greaterThan(0.0).and(normal.length().greaterThan(0)), () => {
        nei.assign(normalEdgeIndicator(depth, normal, depthE, depthW, depthN, depthS, invSize));
      });

      const strength = dei.greaterThan(0).select(float(1.0).sub(dei.mul(this.depthEdgeStrength)), nei.mul(this.normalEdgeStrength).add(1));
      return vec4(texel.mul(strength).rgb, texel.a);
    });

    return pixelation();
  }
}

export const pixelationPass = (scene, camera, pixelSize, normalEdgeStrength, depthEdgeStrength) => new GaragePixelationNode(scene, camera, pixelSize, normalEdgeStrength, depthEdgeStrength);
