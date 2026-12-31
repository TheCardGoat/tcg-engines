import "./layers.css";
import { Canvas, events, useThree, type CanvasProps, type RootStore } from "@react-three/fiber";
import { Component, useEffect } from "react";

// Async canvas creation may complete after its DOM event source has unmounted.
function tabletopEvents(store: RootStore) {
  const manager = events(store);
  return {
    ...manager,
    connect: (target: HTMLElement | null) => {
      if (target) manager.connect?.(target);
    },
  };
}

function RenderLifecycle() {
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const resume = () => {
      if (!document.hidden) invalidate();
    };
    canvas.addEventListener("webglcontextrestored", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      canvas.removeEventListener("webglcontextrestored", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [canvas, invalidate]);
  return null;
}

type TabletopCanvasProps = Omit<CanvasProps, "frameloop"> & {
  /** Enable continuous frames only while an effect needs them. */
  animated?: boolean;
  /** Creation failure, context loss or scene error. Remount the canvas to retry. */
  onUnavailable?: () => void;
};

/**
 * Fiber configures its renderer asynchronously, outside React's error boundary.
 * Acquire the actual board's context before Fiber measures it. A browser can
 * return null without a creation-error event. Three will reuse this context.
 * Renderer factories and externally owned contexts manage their own startup.
 */
function prepareWebGL(canvas: HTMLCanvasElement, gl: CanvasProps["gl"]) {
  if (typeof gl === "function" || (gl && ("render" in gl || "context" in gl || "canvas" in gl))) {
    return true;
  }
  if (typeof WebGL2RenderingContext === "undefined") return false;
  // Match Fiber's renderer defaults and Three's always-alpha context.
  return (
    canvas.getContext("webgl2", {
      powerPreference: "high-performance",
      antialias: true,
      ...gl,
      alpha: true,
    }) !== null
  );
}

/** Persistent demand-rendered surface. Recovery remounts only the renderer. */
export class TabletopCanvas extends Component<TabletopCanvasProps, { failed: boolean }> {
  state = { failed: false };
  private notified = false;
  private prepared?: HTMLCanvasElement;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    if (!this.props.onUnavailable && this.props.fallback == null) throw error;
    this.unavailable();
  }

  private unavailable = () => {
    if (this.notified || (!this.props.onUnavailable && this.props.fallback == null)) return;
    this.notified = true;
    if (!this.state.failed) this.setState({ failed: true });
    this.props.onUnavailable?.();
  };

  private attachCanvas = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    canvas.addEventListener("webglcontextcreationerror", this.unavailable);
    canvas.addEventListener("webglcontextlost", this.unavailable);
    if (this.prepared !== canvas && (this.props.onUnavailable || this.props.fallback != null)) {
      this.prepared = canvas;
      if (!prepareWebGL(canvas, this.props.gl)) this.unavailable();
    }
    return () => {
      canvas.removeEventListener("webglcontextcreationerror", this.unavailable);
      canvas.removeEventListener("webglcontextlost", this.unavailable);
    };
  };

  render() {
    const {
      children,
      animated,
      onUnavailable: _onUnavailable,
      onCreated,
      fallback,
      ...props
    } = this.props;
    if (this.state.failed) return fallback ?? null;
    return (
      <Canvas
        ref={this.attachCanvas}
        events={tabletopEvents}
        dpr={[1, 1.75]}
        {...props}
        frameloop={animated ? "always" : "demand"}
        onCreated={(state) => {
          state.gl.domElement.setAttribute("aria-hidden", "true");
          onCreated?.(state);
        }}
      >
        <RenderLifecycle />
        {children}
      </Canvas>
    );
  }
}
