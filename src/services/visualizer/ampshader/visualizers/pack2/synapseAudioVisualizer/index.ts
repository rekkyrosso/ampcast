import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import buffer_c from './buffer_c.frag';
import buffer_d from './buffer_d.frag';
import image from './image.frag';

const synapseAudioVisualizer: ShaderToyData = {
    id: '7flfzB',
    name: 'Synapse (audio visualizer) by salimdin',
    cpuHeavy: true,
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferA',
            iChannel1: 'music',
        },
        BufferB: {
            code: buffer_b,
            iChannel0: 'BufferA',
        },
        BufferC: {
            code: buffer_c,
            iChannel0: 'BufferA',
            iChannel1: 'BufferB',
        },
        BufferD: {
            code: buffer_d,
            iChannel0: 'BufferA',
            iChannel1: 'BufferC',
        },
        Image: {
            code: image,
            iChannel0: 'BufferD?filter=mipmap',
        },
    },
};

export default synapseAudioVisualizer;
