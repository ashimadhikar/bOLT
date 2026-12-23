'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useStore } from '@/lib/store'

const VERTEX_SHADER = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'

const FRAGMENT_SHADER = `precision mediump float;
uniform vec2 r;
uniform float t, intro, intensity;

void main() {
  vec2 u = gl_FragCoord.xy / r;
  float a = 6.2831853 * t / 16.; // seamless 16s loop
  float n = r.x < 700. ? 14. : 26.;
  float i = floor(u.x * n);
  float f = fract(u.x * n);
  float cx = (i - .5 + smoothstep(0., .5, f)) / n;
  float sx = mix(cx, u.x, .10);
  float d = sx - .5;
  float lift = (1. - intro) * .35;

  // Deep obsidian black base
  vec3 col = vec3(.026, .028, .038);

  // Smooth, visible travelling light sweep across the symmetric arch
  float lx = sx - (.5 + .38 * sin(a));
  float light = exp(-lx * lx / .045);
  float breath = .045 * sin(a);

  // Symmetric teal-green wings: low in the middle, rising smoothly to both sides
  float ty = .34 + 1.05 * d * d + breath - lift;
  float dy = u.y - ty;
  float teal = exp(-dy * dy / (dy > 0. ? .054 : .060));
  teal *= 1. - smoothstep(.36, .52, abs(d)) * .55;
  vec3 wingBase = mix(vec3(.12, .64, .66), vec3(.30, .88, .90), smoothstep(.10, .46, abs(d)));
  col = mix(col, wingBase, clamp(teal * intro * intensity * (.58 + .42 * light), 0., 1.));
  col += vec3(.12, .34, .38) * teal * light * intro * intensity;

  // Symmetric royal-blue dome rising & falling smoothly from the bottom center
  float edge = .36 - .96 * d * d - breath * .75 - lift;
  float body = 1. - smoothstep(edge - .11, edge + .16, u.y);
  float depth = clamp((edge - u.y) / .33, 0., 1.);
  vec3 domeRim = vec3(.24, .44, .96);
  vec3 domeMid = vec3(.12, .20, .62);
  vec3 domeDeep = vec3(.038, .026, .12);
  vec3 blue = mix(domeRim, domeMid, smoothstep(0., .46, depth));
  blue = mix(blue, domeDeep, smoothstep(.46, 1., depth));
  col = mix(col, blue, clamp(body * intro * intensity * (.82 + .24 * light), 0., 1.));

  // Clean symmetric >< black negative space framing the aurora
  float topCone = smoothstep(.46 + .96 * abs(d), .78 + .96 * abs(d), u.y);
  float cornerDark = smoothstep(.20, .48, abs(d)) * (1. - smoothstep(.0, .28, u.y));
  float darknessMask = clamp(topCone * .76 + cornerDark * .62, 0., .82);
  col = mix(col, vec3(.026, .028, .038), darknessMask);

  // Smooth drifting shadow band across the columns
  float sh = .5 + .5 * cos(6.2831853 * (sx * 1.1 + u.y * .25) - a * 2.);
  col *= 1. - .34 * sh * sh * sh;

  // Smooth stepped glass column shading + moving light glint
  col *= .92 + .11 * smoothstep(0., 1., f) * (1. - smoothstep(.85, 1., f));
  col += vec3(.026, .048, .068) * smoothstep(.86, 1., f) * light * intro * intensity * (1. - darknessMask);

  // Dither to prevent banding
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`

const FALLBACK_BG =
  'radial-gradient(85% 42% at 50% 100%, rgba(52, 80, 208, 0.85), transparent), radial-gradient(50% 35% at 15% 75%, rgba(48, 219, 219, 0.3), transparent), radial-gradient(50% 35% at 85% 75%, rgba(48, 219, 219, 0.3), transparent), #06070a'

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export function AtmosphericBackground({
  variant = 'hero',
  staticFrame = false,
}: {
  variant?: 'hero' | 'app'
  staticFrame?: boolean
}) {
  const { profile } = useStore()
  const pathname = usePathname()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [webglFailed, setWebglFailed] = useState(false)
  const [systemReduced, setSystemReduced] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setSystemReduced(mq.matches)
    const onChange = () => setSystemReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const isCodeEditor = Boolean(pathname?.endsWith('/code'))
  const motionAllowed = profile.backgroundMotion && !profile.reducedMotion && (!systemReduced || profile.backgroundMotion)
  const isStatic = staticFrame || isCodeEditor || !motionAllowed
  const strength = Math.max(0.2, Math.min(1.25, (variant === 'hero' ? 1 : 0.72) * profile.intensity))

  const settingsRef = useRef({ isStatic, strength, isHero: variant === 'hero' })
  settingsRef.current = { isStatic, strength, isHero: variant === 'hero' }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' })
    if (!gl) {
      setWebglFailed(true)
      return
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    if (!vs || !fs) {
      setWebglFailed(true)
      return
    }

    const program = gl.createProgram()
    if (!program) {
      setWebglFailed(true)
      return
    }
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setWebglFailed(true)
      return
    }
    gl.useProgram(program)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    const uResolution = gl.getUniformLocation(program, 'r')
    const uTime = gl.getUniformLocation(program, 't')
    const uIntro = gl.getUniformLocation(program, 'intro')
    const uIntensity = gl.getUniformLocation(program, 'intensity')

    let rafId = 0
    let last = 0
    let start: number | null = null
    let disposed = false

    const renderFrame = (ms: number) => {
      if (disposed) return
      const { isStatic: staticMode, strength: currentStrength, isHero } = settingsRef.current

      const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
      const w = Math.max(1, (canvas.clientWidth * dpr) | 0)
      const h = Math.max(1, (canvas.clientHeight * dpr) | 0)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }

      start ??= ms
      const p = staticMode || !isHero ? 1 : Math.min((ms - start) / 1800, 1)
      const easedIntro = 1 - Math.pow(1 - p, 3)

      gl.uniform2f(uResolution, w, h)
      gl.uniform1f(uTime, staticMode ? 2.4 : (ms / 1000) % 16)
      gl.uniform1f(uIntro, easedIntro)
      gl.uniform1f(uIntensity, currentStrength)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const loop = (ms: number) => {
      if (disposed) return
      if (settingsRef.current.isStatic || document.visibilityState === 'hidden') return
      rafId = requestAnimationFrame(loop)
      if (ms - last < 33) return
      last = ms
      renderFrame(ms)
    }

    const onVisibilityOrResize = () => {
      cancelAnimationFrame(rafId)
      if (document.visibilityState === 'hidden') return
      if (settingsRef.current.isStatic) {
        renderFrame(performance.now())
      } else {
        last = 0
        rafId = requestAnimationFrame(loop)
      }
    }

    renderFrame(performance.now())
    if (!settingsRef.current.isStatic && document.visibilityState !== 'hidden') {
      rafId = requestAnimationFrame(loop)
    }

    document.addEventListener('visibilitychange', onVisibilityOrResize)
    window.addEventListener('resize', onVisibilityOrResize)

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      document.removeEventListener('visibilitychange', onVisibilityOrResize)
      window.removeEventListener('resize', onVisibilityOrResize)
      gl.deleteBuffer(buffer)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      gl.deleteProgram(program)
    }
  }, [isStatic, strength])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={webglFailed ? { background: FALLBACK_BG } : { background: '#06070a' }}
    >
      {!webglFailed && <canvas ref={canvasRef} className="block h-full w-full" />}
    </div>
  )
}
