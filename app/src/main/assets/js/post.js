// 後製：光暈、調色、暗角、衝刺速度線。裝置不支援或太慢時直接輸出。
(function (root) {
  'use strict';
  const T = THREE, VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  function create(renderer) {
    const ok = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
    const rt = s => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: s, depthBuffer: s > 0 });
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    const mk = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    const full = ok && rt(4), a = ok && rt(0), b = ok && rt(0), c = ok && rt(0), d = ok && rt(0);
    const bright = mk('varying vec2 u; uniform sampler2D m; uniform vec2 px; void main(){ vec3 s = vec3(0.); for (int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.:1., i==0||i==2?-1.:1.); s += min(texture2D(m, u+o*px).rgb, vec3(4.)); } s *= .25; float l = max(s.r, max(s.g, s.b)); gl_FragColor = vec4(s*smoothstep(.85, 1.5, l), 1.); }', { m: { value: null }, px: { value: new T.Vector2() } });
    const blur = mk('varying vec2 u; uniform sampler2D m; uniform vec2 px; void main(){ vec3 s = texture2D(m,u).rgb*.227; s += (texture2D(m,u+px*1.385).rgb+texture2D(m,u-px*1.385).rgb)*.316; s += (texture2D(m,u+px*3.231).rgb+texture2D(m,u-px*3.231).rgb)*.0703; gl_FragColor = vec4(s,1.); }', { m: { value: null }, px: { value: new T.Vector2() } });
    const out = mk(`varying vec2 u; uniform sampler2D m, g1, g2; uniform float t, rush; 
      float h(float n){ return fract(sin(n*91.7)*4375.5); }
      void main(){ vec2 p = u - vec2(.5,.56); float r = length(p); vec3 c = texture2D(m,u).rgb;
        if (rush > .01) { vec3 s = c; for (int i=1;i<5;i++) s += texture2D(m, u - p*float(i)*.014*rush*smoothstep(.18,.6,r)).rgb; c = s*.2; }
        c += texture2D(g1,u).rgb*.38 + texture2D(g2,u).rgb*.42;
        c = mix(c, .8 + .2*(1.-exp(-(c-.8)/.2*.55)), step(.8, c));
        float y = dot(c, vec3(.2126,.7152,.0722)); c = max(mix(vec3(y), c, 1.13), 0.);
        c *= 1. - smoothstep(.35,.85,r)*.24;
        float k = floor(atan(p.x,p.y)*22.); float ln = step(.72, h(k+floor(t*16.)))*smoothstep(.3+.2*h(k),.75,r); c = mix(c, vec3(1.), ln*rush*.38);
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`, { m: { value: null }, g1: { value: null }, g2: { value: null }, t: { value: 0 }, rush: { value: 0 } });
    const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(sc, cam); };
    const soft = (src, x, y) => { blur.uniforms.m.value = src.texture; blur.uniforms.px.value.set(1 / x.width, 0); pass(blur, x); blur.uniforms.m.value = x.texture; blur.uniforms.px.value.set(0, 1 / y.height); pass(blur, y); };
    return {
      on: ok,
      resize(w, h) { if (!ok) return; full.setSize(w, h); for (const x of [a, b]) x.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); for (const x of [c, d]) x.setSize(Math.max(1, w >> 4), Math.max(1, h >> 4)); bright.uniforms.px.value.set(1 / w, 1 / h); },
      render(scene, camera, t, rush) {
        if (!this.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
        renderer.setRenderTarget(full); renderer.render(scene, camera); const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
        bright.uniforms.m.value = full.texture; pass(bright, a); soft(a, b, a); soft(a, c, d); soft(d, c, d);
        Object.assign(out.uniforms.m, { value: full.texture }); out.uniforms.g1.value = a.texture; out.uniforms.g2.value = d.texture; out.uniforms.t.value = t; out.uniforms.rush.value = rush; pass(out, null); renderer.shadowMap.autoUpdate = auto;
      }
    };
  }
  root.POST = { create };
})(window);
