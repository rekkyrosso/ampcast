#version 300 es
#ifdef GL_ES
precision highp float;
precision highp int;
precision mediump sampler3D;
#endif
in vec2 as_Position;
void main() {
    gl_Position = vec4(as_Position, 0.0, 1.0);
}